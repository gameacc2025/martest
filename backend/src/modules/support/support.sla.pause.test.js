const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const Module = require('node:module');

const serviceDir = __dirname;

function injectMock(relativePath, exportsObj) {
  const resolved = require.resolve(path.join(serviceDir, relativePath));
  const original = require.cache[resolved];
  require.cache[resolved] = new Module(resolved);
  require.cache[resolved].exports = exportsObj;
  require.cache[resolved].loaded = true;
  test.after(() => {
    if (original) require.cache[resolved] = original;
    else delete require.cache[resolved];
  });
}

injectMock('../../config/db', {});
injectMock('../notifications/notification.dispatch.service', { dispatchNotification: async () => ({}) });
const auditPath = require.resolve('../audit/audit.service');
const previousAudit = require.cache[auditPath];
const auditCalls = [];
require.cache[auditPath] = new Module(auditPath);
require.cache[auditPath].exports = {
  recordAuditLogExplicit: async (entry) => { auditCalls.push(entry); return { id: auditCalls.length }; },
};
require.cache[auditPath].loaded = true;
const service = require('./support.service');
test.after(() => { if (previousAudit) require.cache[auditPath] = previousAudit; else delete require.cache[auditPath]; });

const calendar = {
  timezone: 'UTC',
  workDays: [1, 2, 3, 4, 5],
  workStartHour: 9,
  workEndHour: 18,
  holidays: [],
};
const policy = {
  id: 1,
  priority: 'NORMAL',
  firstResponseMinutes: 360,
  resolutionMinutes: 480,
  workingCalendar: calendar,
  isActive: true,
};

function makePrisma() {
  const ticket = {
    id: 51,
    status: 'OPEN',
    priority: 'NORMAL',
    categoryId: 2,
    createdAt: new Date('2026-11-16T09:00:00.000Z'),
    firstResponseDueAt: new Date('2026-11-16T15:00:00.000Z'),
    resolveDueAt: new Date('2026-11-16T17:00:00.000Z'),
    firstRespondedAt: null,
    resolvedAt: null,
    closedAt: null,
    category: { slaPolicies: [policy] },
  };
  const events = [];
  const prisma = {
    supportTicket: {
      findUnique: async () => ({ ...ticket }),
      findFirst: async ({ where }) => where.id === ticket.id ? { ...ticket } : null,
      update: async ({ data }) => {
        Object.assign(ticket, data);
        return { ...ticket };
      },
    },
    supportEvent: {
      findFirst: async ({ where }) => events
        .filter((event) => event.ticketId === where.ticketId && event.eventType === where.eventType)
        .sort((a, b) => new Date(b.occurredAt) - new Date(a.occurredAt))[0] || null,
      create: async ({ data }) => {
        const event = { id: events.length + 1, ...data };
        events.push(event);
        return event;
      },
    },
    supportSlaPolicy: {
      findFirst: async () => null,
    },
    $transaction: async (callback) => callback(prisma),
  };
  return { prisma, ticket, events };
}

test('calculateWorkingMinutesBetween excludes nights and non-working days', () => {
  // Monday 17:00 UTC to Tuesday 10:00 UTC = 1 hour Monday (17:00-18:00) + 1 hour Tuesday (09:00-10:00) = 120 minutes
  const monday = new Date('2026-11-16T17:00:00.000Z');
  const tuesday = new Date('2026-11-17T10:00:00.000Z');
  assert.equal(service.calculateWorkingMinutesBetween(monday, tuesday, calendar), 120);
});

test('active SLA pause freezes both displayed deadlines by working time', async () => {
  const { prisma } = makePrisma();
  auditCalls.length = 0;
  // Pause at 10:00 UTC (within working hours 09:00-18:00)
  const pausedAt = new Date('2026-11-16T10:00:00.000Z');
  // Now at 11:00 UTC (1 hour of paused working time elapsed)
  const now = new Date('2026-11-16T11:00:00.000Z');
  await service.pauseSla(prisma, 51, 7, 'Waiting for customer', pausedAt);
  assert.equal(auditCalls.length, 1);
  assert.equal(auditCalls[0].action, 'SUPPORT_SLA_PAUSED');
  assert.equal(auditCalls[0].actorUserId, 7);
  assert.equal(auditCalls[0].tx, prisma);
  assert.deepEqual(auditCalls[0].after, { slaPaused: true });
  assert.equal(JSON.stringify(auditCalls[0]).includes('Waiting for customer'), false);

  const details = await service.getSlaDetails(prisma, 51, { id: 7, accessType: 'STAFF' }, now);
  assert.equal(details.isPaused, true);
  assert.equal(details.pausedAt.getTime(), pausedAt.getTime());
  // Original firstResponseDueAt: 15:00 UTC, + 60 min paused = 16:00 UTC
  assert.equal(details.firstResponse.dueAt.getTime(), new Date('2026-11-16T16:00:00.000Z').getTime());
  // Original resolveDueAt: 17:00 UTC, + 60 min paused = 18:00 UTC
  assert.equal(details.resolution.dueAt.getTime(), new Date('2026-11-16T18:00:00.000Z').getTime());
});

test('resume SLA persists the paused working minutes into both due dates', async () => {
  const { prisma, ticket, events } = makePrisma();
  auditCalls.length = 0;
  const pausedAt = new Date('2026-11-16T10:00:00.000Z');
  const resumedAt = new Date('2026-11-16T11:00:00.000Z');
  await service.pauseSla(prisma, 51, 7, 'Waiting for customer', pausedAt);
  await service.resumeSla(prisma, 51, 7, 'Customer replied', resumedAt);

  // After resume, both due dates should be extended by 60 minutes
  assert.equal(ticket.firstResponseDueAt.getTime(), new Date('2026-11-16T16:00:00.000Z').getTime());
  assert.equal(ticket.resolveDueAt.getTime(), new Date('2026-11-16T18:00:00.000Z').getTime());
  assert.equal(events.at(-1).eventType, 'SLA_RESUMED');
  assert.equal(events.at(-1).payload.pausedWorkingMinutes, 60);
  assert.deepEqual(auditCalls.map((entry) => entry.action), ['SUPPORT_SLA_PAUSED', 'SUPPORT_SLA_RESUMED']);
  assert.equal(auditCalls.every((entry) => entry.tx === prisma && entry.actorUserId === 7), true);
  assert.deepEqual(auditCalls[1].after, { slaPaused: false, pausedWorkingMinutes: 60 });
  assert.equal(JSON.stringify(auditCalls).includes('Customer replied'), false);

  const details = await service.getSlaDetails(prisma, 51, { id: 7, accessType: 'STAFF' }, resumedAt);
  assert.equal(details.isPaused, false);
  assert.equal(details.firstResponse.dueAt.getTime(), ticket.firstResponseDueAt.getTime());
});

test('pause rejects a second active pause and resume rejects an unpaused ticket', async () => {
  const { prisma } = makePrisma();
  const pausedAt = new Date('2026-11-16T10:00:00.000Z');
  await service.pauseSla(prisma, 51, 7, 'Waiting', pausedAt);
  await assert.rejects(
    () => service.pauseSla(prisma, 51, 7, 'Duplicate pause', new Date('2026-11-16T10:30:00.000Z')),
    (error) => error.code === 'SUPPORT_SLA_ALREADY_PAUSED' && error.statusCode === 409,
  );

  const fresh = makePrisma();
  await assert.rejects(
    () => service.resumeSla(fresh.prisma, 51, 7, 'No active pause', new Date('2026-11-16T11:00:00.000Z')),
    (error) => error.code === 'SUPPORT_SLA_NOT_PAUSED' && error.statusCode === 409,
  );
});


test('SLA working hours use the configured IANA timezone, not the host timezone', () => {
  const tehranCalendar = { ...calendar, timezone: 'Asia/Tehran' };
  const start = new Date('2026-11-16T05:00:00.000Z'); // Monday 08:30 in Tehran
  const end = new Date('2026-11-16T08:00:00.000Z'); // Monday 11:30 in Tehran

  assert.equal(service.isWorkingDay(start, tehranCalendar), true);
  assert.equal(service.calculateWorkingMinutesBetween(start, end, tehranCalendar), 150);
  assert.equal(
    service.addWorkingMinutes(start, 120, tehranCalendar).toISOString(),
    '2026-11-16T07:30:00.000Z', // Monday 11:00 in Tehran
  );
});

test('SLA holidays are interpreted as dates in the configured timezone', () => {
  const holidayCalendar = {
    ...calendar,
    timezone: 'Asia/Tehran',
    holidays: ['2026-11-16'],
  };
  const monday = new Date('2026-11-16T05:00:00.000Z');

  assert.equal(service.isWorkingDay(monday, holidayCalendar), false);
  assert.equal(
    service.addWorkingMinutes(monday, 60, holidayCalendar).toISOString(),
    '2026-11-17T06:30:00.000Z', // Tuesday 10:00 in Tehran
  );
});


test('invalid persisted SLA timezone or working hours fall back to the safe default calendar', () => {
  const invalidTimezone = service.parseWorkingCalendar({ ...calendar, timezone: 'Not/A_Timezone' });
  const invalidHours = service.parseWorkingCalendar({ ...calendar, workStartHour: 19, workEndHour: 9 });

  assert.equal(invalidTimezone.timezone, 'Asia/Tehran');
  assert.equal(invalidHours.timezone, 'Asia/Tehran');
  assert.equal(invalidHours.workStartHour, 9);
  assert.equal(invalidHours.workEndHour, 18);
});
