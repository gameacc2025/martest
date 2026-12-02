import { describe, expect, it } from 'vitest';
import { renderArticleContent, sanitizeHtml } from './sanitizeHtml';

describe('CMS article HTML sanitization', () => {
  it('keeps ordinary formatting while removing executable elements and event handlers', () => {
    const output = sanitizeHtml('<h2 onclick="alert(1)">Safe</h2><p><strong>Text</strong><script>alert(1)</script><img src="/cover.jpg" onerror="alert(2)"></p>');

    expect(output).toContain('<h2>Safe</h2>');
    expect(output).toContain('<strong>Text</strong>');
    expect(output).toContain('src="/cover.jpg"');
    expect(output).not.toMatch(/onclick|onerror|script|alert/i);
  });

  it('rejects javascript, data, protocol-relative and backslash-normalized URL payloads', () => {
    const output = sanitizeHtml('<a href="javascript:alert(1)">bad link</a><img src="data:text/html,x"><a href="//evil.example">external</a><a href="/\\evil.example">backslash</a><img src="/\\evil.example/image.png">');

    expect(output).toContain('<a>bad link</a>');
    expect(output).toContain('<a>backslash</a>');
    expect(output).toContain('<img>');
    expect(output).not.toMatch(/javascript:|data:|evil\.example/i);
  });

  it('removes SVG and embedded document elements with their executable descendants', () => {
    expect(sanitizeHtml('<svg onload="alert(1)"><script>alert(2)</script></svg>')).toBe('');
    expect(sanitizeHtml('<iframe src="https://evil.example"></iframe>')).toBe('');
    expect(sanitizeHtml('<p>Visible</p>')).toBe('<p>Visible</p>');
  });

  it('adds safe rel attributes to links opening a new tab', () => {
    expect(sanitizeHtml('<a href="https://example.com" target="_blank">Read</a>'))
      .toBe('<a href="https://example.com" target="_blank" rel="noopener noreferrer">Read</a>');
  });

  it('renders PLAIN and MARKDOWN content as escaped text rather than HTML', () => {
    expect(renderArticleContent({ contentFormat: 'PLAIN', content: '<img src=x onerror=alert(1)>\nHello' }))
      .toBe('&lt;img src=x onerror=alert(1)&gt;<br>Hello');
  });
});


it('renders server-produced Markdown HTML through the same browser sanitizer', () => {
  const output = renderArticleContent({
    contentFormat: 'MARKDOWN',
    content: '# Heading',
    renderedContent: '<h1>Heading</h1><img src=x onerror="alert(1)">',
  });

  expect(output).toContain('<h1>Heading</h1>');
  expect(output).not.toMatch(/onerror|alert/i);
});
