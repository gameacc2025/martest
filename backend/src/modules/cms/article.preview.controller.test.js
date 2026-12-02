const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const Module = require('node:module');

const modulePaths = {
  controller: require.resolve('./article.controller'),
  service: require.resolve('./article.service'),
  preview: require.resolve('./preview.service'),
  success: require.resolve('../../utils/success'),
};
const previous = Object.fromEntries(Object.entries(modulePaths).map(([key, id]) => [key, require.cache[id]]));
const previewMock = { validatePreviewToken: async () => null };
const install = (id, exports) => {
  require.cache[id] = new Module(id);
  require.cache[id].exports = exports;
  require.cache[id].loaded = true;
};
install(modulePaths.service, {});
install(modulePaths.preview, previewMock);
install(modulePaths.success, { success: (data) => ({ data }) });
delete require.cache[modulePaths.controller];
const controller = require('./article.controller');

function createReply() {
  return {
    headers: {},
    statusCode: 200,
    payload: null,
    header(name, value) { this.headers[name] = value; return this; },
    code(value) { this.statusCode = value; return this; },
    send(value) { this.payload = value; return this; },
  };
}

test('preview responses are private, non-cacheable and sanitize legacy HTML', async () => {
  previewMock.validatePreviewToken = async () => ({
    id: 3,
    title: 'Draft',
    contentFormat: 'HTML',
    content: '<p onclick="x">safe<script>alert(1)</script></p>',
  });
  const reply = createReply();
  await controller.getByPreviewToken({ params: { token: 'a'.repeat(64) } }, reply);

  assert.equal(reply.headers['Cache-Control'], 'no-store, private, max-age=0');
  assert.equal(reply.headers.Pragma, 'no-cache');
  assert.equal(reply.payload.data.content, '<p>safe</p>');
});

test('invalid preview responses also carry no-store headers', async () => {
  previewMock.validatePreviewToken = async () => null;
  const reply = createReply();
  await controller.getByPreviewToken({ params: { token: 'b'.repeat(64) } }, reply);

  assert.equal(reply.statusCode, 404);
  assert.equal(reply.headers['Cache-Control'], 'no-store, private, max-age=0');
  assert.equal(reply.headers.Pragma, 'no-cache');
});

test.after(() => {
  delete require.cache[modulePaths.controller];
  for (const [key, id] of Object.entries(modulePaths)) {
    if (previous[key]) require.cache[id] = previous[key];
    else delete require.cache[id];
  }
});
