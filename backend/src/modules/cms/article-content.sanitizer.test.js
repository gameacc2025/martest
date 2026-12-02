const test = require('node:test');
const assert = require('node:assert/strict');
const {
  sanitizeArticleHtml,
  sanitizeArticleContent,
  sanitizeArticleForDelivery,
} = require('./article-content.sanitizer');

test('article sanitizer preserves editorial formatting and removes executable markup', () => {
  const output = sanitizeArticleHtml(
    '<h2 onclick="alert(1)">Safe</h2><p><strong>Text</strong><script>alert(2)</script><img src="/cover.jpg" onerror="alert(3)"></p>',
  );

  assert.ok(output.includes('<h2>Safe</h2>'));
  assert.ok(output.includes('<strong>Text</strong>'));
  assert.ok(output.includes('src="/cover.jpg"'));
  assert.doesNotMatch(output, /onclick|onerror|script|alert/i);
});

test('article sanitizer drops SVG, embedded documents, styles and their descendants', () => {
  for (const payload of [
    '<svg onload="alert(1)"><script>alert(2)</script></svg>',
    '<iframe src="https://evil.example"><p>hidden</p></iframe>',
    '<object><img src=x onerror=alert(1)></object>',
    '<style>body{background:url(javascript:alert(1))}</style>',
  ]) {
    assert.equal(sanitizeArticleHtml(payload), '');
  }
});

test('article sanitizer rejects dangerous, protocol-relative and backslash-normalized URLs', () => {
  const output = sanitizeArticleHtml(
    '<a href="javascript:alert(1)">js</a><a href="//evil.example">protocol</a><a href="/\\evil.example">backslash</a><img src="data:text/html,x"><a href="https://safe.example" target="_blank">safe</a>',
  );

  assert.ok(output.includes('<a>js</a>'));
  assert.ok(output.includes('<a>protocol</a>'));
  assert.ok(output.includes('<a>backslash</a>'));
  assert.ok(output.includes('href="https://safe.example"'));
  assert.ok(output.includes('rel="noopener noreferrer"'));
  assert.doesNotMatch(output, /javascript:|data:|evil\.example/i);
});

test('plain and Markdown article content are preserved as text for their renderer', () => {
  const content = '<img src=x onerror=alert(1)> **literal**';
  assert.equal(sanitizeArticleContent(content, 'PLAIN'), content);
  assert.equal(sanitizeArticleContent(content, 'MARKDOWN'), content);
  assert.equal(sanitizeArticleContent(null, 'HTML'), null);
});

test('public and preview projections sanitize legacy stored HTML at delivery time', async () => {
  const article = { id: 7, contentFormat: 'HTML', content: '<p onmouseover="x">safe<script>x</script></p>' };
  const delivered = await sanitizeArticleForDelivery(article);
  assert.notEqual(delivered, article);
  assert.equal(delivered.id, 7);
  assert.equal(delivered.content, '<p>safe</p>');
  assert.equal(article.content, '<p onmouseover="x">safe<script>x</script></p>');
});

test('public Markdown projections render rich formatting and sanitize raw HTML', async () => {
  const source = '# Article title\n\n**Bold text**\n\n<script>alert(1)</script>';
  const delivered = await sanitizeArticleForDelivery({
    id: 8,
    contentFormat: 'MARKDOWN',
    content: source,
  });

  assert.equal(delivered.id, 8);
  assert.equal(delivered.content, source);
  assert.match(delivered.renderedContent, /<h1>Article title<\/h1>/);
  assert.match(delivered.renderedContent, /<strong>Bold text<\/strong>/);
  assert.doesNotMatch(delivered.renderedContent, /script|alert/i);
});
