const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const Module = require('node:module');
const Fastify = require('fastify');

function injectMock(relativePath, exportsObj) {
  const resolved = require.resolve(path.join(__dirname, relativePath));
  const original = require.cache[resolved];
  require.cache[resolved] = new Module(resolved);
  require.cache[resolved].exports = exportsObj;
  require.cache[resolved].loaded = true;
  test.after(() => {
    if (original) require.cache[resolved] = original;
    else delete require.cache[resolved];
  });
}

const controller = {};
for (const name of ['listPublic', 'getPublicBySlug', 'getPublicById', 'getByPreviewToken', 'listAdmin', 'getAdmin', 'create', 'update', 'changeStatus', 'deleteArticle', 'listRevisions', 'getRevision', 'restoreRevision', 'generatePreviewToken']) {
  controller[name] = async (request, reply) => reply.code(name === 'create' ? 201 : 200).send({ ok: true });
}
injectMock('./article.controller', controller);
const routes = require('./article.routes');

async function buildApp() {
  const app = Fastify();
  app.decorate('authenticate', async (request, reply) => {
    const raw = request.headers['x-test-user'];
    if (!raw) return reply.code(401).send({ error: true, code: 'UNAUTHORIZED' });
    request.user = JSON.parse(raw);
  });
  await app.register(routes, { prefix: '/api/v1/cms/articles' });
  await app.ready();
  return app;
}
const header = (permissions = []) => ({ 'x-test-user': JSON.stringify({ id: 7, accessType: 'STAFF', permissions, roles: [] }) });
const article = (status) => ({ title: 'Test article', content: '<p>Safe</p>', ...(status ? { status } : {}) });

test('article create requires a separate publish permission for immediate publication', async () => {
  const app = await buildApp();
  const denied = await app.inject({ method: 'POST', url: '/api/v1/cms/articles/manage', headers: header(['cms.articles.create']), payload: article('PUBLISHED') });
  assert.equal(denied.statusCode, 403);
  const allowed = await app.inject({ method: 'POST', url: '/api/v1/cms/articles/manage', headers: header(['cms.articles.create', 'cms.articles.publish']), payload: article('PUBLISHED') });
  assert.equal(allowed.statusCode, 201);
  await app.close();
});

test('article create requires publish permission for scheduled publication', async () => {
  const app = await buildApp();
  const response = await app.inject({ method: 'POST', url: '/api/v1/cms/articles/manage', headers: header(['cms.articles.create']), payload: article('SCHEDULED') });
  assert.equal(response.statusCode, 403);
  await app.close();
});

test('article update requires publish permission only when publishing or scheduling', async () => {
  const app = await buildApp();
  const denied = await app.inject({ method: 'PATCH', url: '/api/v1/cms/articles/manage/1', headers: header(['cms.articles.update']), payload: { status: 'PUBLISHED' } });
  assert.equal(denied.statusCode, 403);
  const allowed = await app.inject({ method: 'PATCH', url: '/api/v1/cms/articles/manage/1', headers: header(['cms.articles.update', 'cms.articles.publish']), payload: { status: 'PUBLISHED' } });
  assert.equal(allowed.statusCode, 200);
  const ordinaryEdit = await app.inject({ method: 'PATCH', url: '/api/v1/cms/articles/manage/1', headers: header(['cms.articles.update']), payload: { title: 'Revised title' } });
  assert.equal(ordinaryEdit.statusCode, 200);
  await app.close();
});

test('status route requires publish permission for PUBLISHED and SCHEDULED transitions', async () => {
  const app = await buildApp();
  for (const status of ['PUBLISHED', 'SCHEDULED']) {
    const response = await app.inject({ method: 'PATCH', url: '/api/v1/cms/articles/manage/1/status', headers: header(['cms.articles.update']), payload: { status } });
    assert.equal(response.statusCode, 403);
  }
  const archived = await app.inject({ method: 'PATCH', url: '/api/v1/cms/articles/manage/1/status', headers: header(['cms.articles.update']), payload: { status: 'ARCHIVED' } });
  assert.equal(archived.statusCode, 200);
  await app.close();
});

test('revision restore requires explicit publish permission because a snapshot can be published', async () => {
  const app = await buildApp();
  const denied = await app.inject({ method: 'POST', url: '/api/v1/cms/articles/manage/1/revisions/1/restore', headers: header(['cms.articles.update']) });
  assert.equal(denied.statusCode, 403);
  const allowed = await app.inject({ method: 'POST', url: '/api/v1/cms/articles/manage/1/revisions/1/restore', headers: header(['cms.articles.update', 'cms.articles.publish']) });
  assert.equal(allowed.statusCode, 200);
  await app.close();
});
