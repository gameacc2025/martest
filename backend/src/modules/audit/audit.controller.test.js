const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

let exportRows = [];
let exportArgs = null;
const servicePath = require.resolve('./audit.service');
const originalServiceModule = require.cache[servicePath];
require.cache[servicePath] = new Module(servicePath);
require.cache[servicePath].exports = { exportAuditLogs: async (args) => { exportArgs = args; return exportRows; } };
require.cache[servicePath].loaded = true;
const controller = require('./audit.controller');
test.after(() => { if (originalServiceModule) require.cache[servicePath] = originalServiceModule; else delete require.cache[servicePath]; });

function makeReply() {
  const headers = {}; let body;
  return { headers, get body() { return body; }, header(name, value) { headers[name] = value; return this; }, send(value) { body = value; return value; } };
}
const staffRequest = (format) => ({ user: { accessProfile: { type: 'STAFF', isActive: true } }, query: { format } });

test('CSV export neutralizes spreadsheet formula prefixes in untrusted audit fields', async () => {
  exportRows = [{ id: 7, action: '=HYPERLINK("https://evil.example","click")', entityType: '  =1+1', entityId: '\t@SUM(1,1)', userId: 12, userEmail: '+1+1', userPhone: '-1+1', ipAddress: '@SUM(1,1)', userAgent: '\r=cmd|/C calc', severity: 'INFO', metadata: { note: '=HYPERLINK("https://evil.example","click")' }, createdAt: '2026-12-04T00:00:00.000Z' }];
  const reply = makeReply();
  await controller.exportAuditLogsHandler(staffRequest('csv'), reply);
  assert.equal(exportArgs.sortBy, 'occurredAt');
  assert.equal(reply.headers['Content-Type'], 'text/csv; charset=utf-8');
  for (const dangerous of ["'=HYPERLINK", "'  =1+1", "'\t@SUM", "'+1+1", "'-1+1", "'@SUM", "'\r=cmd"]) assert.ok(reply.body.includes(dangerous), 'CSV should neutralize ' + dangerous);
  assert.ok(reply.body.includes('"7"'), 'numeric IDs remain unchanged');
});

test('JSON audit export keeps original data unchanged', async () => {
  const row = { id: 8, action: '=1+1', metadata: { note: '=1+1' } };
  exportRows = [row]; const reply = makeReply();
  await controller.exportAuditLogsHandler(staffRequest('json'), reply);
  assert.equal(reply.headers['Content-Type'], 'application/json; charset=utf-8');
  assert.deepEqual(reply.body.data, [row]);
});