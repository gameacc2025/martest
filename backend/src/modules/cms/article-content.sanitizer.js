const sanitizeHtml = require('sanitize-html');

let markedModulePromise;

const ARTICLE_ALLOWED_TAGS = [
  'a', 'b', 'blockquote', 'br', 'caption', 'code', 'dd', 'del', 'div', 'dl', 'dt',
  'em', 'figcaption', 'figure', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr',
  'i', 'img', 'li', 'ol', 'p', 'pre', 's', 'small', 'span', 'strong', 'sub',
  'sup', 'table', 'tbody', 'td', 'th', 'thead', 'tr', 'u', 'ul',
];

const ARTICLE_DROP_CONTENT_TAGS = [
  'audio', 'button', 'embed', 'form', 'iframe', 'math', 'noembed', 'noframes',
  'noscript', 'object', 'option', 'script', 'select', 'source', 'style', 'svg',
  'template', 'textarea', 'video', 'xmp',
];

function isSafeArticleUrl(value, attribute) {
  const url = String(value || '').trim().replace(/[\u0000-\u0020\u007f]+/g, '');
  if (!url || url.includes('\\') || url.startsWith('//')) return false;
  if (attribute === 'href' && url.startsWith('#')) return true;
  if (url.startsWith('/') || url.startsWith('./') || url.startsWith('../')) return true;

  try {
    const protocol = new URL(url).protocol;
    return attribute === 'href'
      ? ['http:', 'https:', 'mailto:'].includes(protocol)
      : ['http:', 'https:'].includes(protocol);
  } catch {
    return false;
  }
}

function sanitizeUrlAttribute(attribute, value) {
  if (value === undefined || isSafeArticleUrl(value, attribute)) return value;
  return undefined;
}

const ARTICLE_SANITIZER_OPTIONS = {
  allowedTags: ARTICLE_ALLOWED_TAGS,
  allowedAttributes: {
    a: ['href', 'rel', 'target', 'title'],
    img: ['src', 'alt', 'height', 'title', 'width'],
    td: ['colspan', 'rowspan'],
    th: ['colspan', 'rowspan'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  allowProtocolRelative: false,
  nonTextTags: ARTICLE_DROP_CONTENT_TAGS,
  transformTags: {
    a: (_tagName, attributes) => {
      const next = { ...attributes };
      next.href = sanitizeUrlAttribute('href', next.href);
      if (next.href === undefined) delete next.href;
      if (next.target === '_blank') next.rel = 'noopener noreferrer';
      return { tagName: 'a', attribs: next };
    },
    img: (_tagName, attributes) => {
      const next = { ...attributes };
      next.src = sanitizeUrlAttribute('src', next.src);
      if (next.src === undefined) delete next.src;
      return { tagName: 'img', attribs: next };
    },
  },
};

function sanitizeArticleHtml(content) {
  if (typeof content !== 'string' || content.length === 0) return content;
  return sanitizeHtml(content, ARTICLE_SANITIZER_OPTIONS);
}

function sanitizeArticleContent(content, contentFormat = 'HTML') {
  return contentFormat === 'HTML' ? sanitizeArticleHtml(content) : content;
}

async function renderArticleMarkdown(content) {
  if (typeof content !== 'string' || content.length === 0) return '';
  markedModulePromise ||= import('marked');
  const { marked } = await markedModulePromise;
  const rendered = marked.parse(content, { async: false, gfm: true });
  if (typeof rendered !== 'string') throw new TypeError('Markdown renderer returned a non-string result.');
  return sanitizeArticleHtml(rendered);
}

async function sanitizeArticleForDelivery(article) {
  if (!article || typeof article !== 'object') return article;
  const delivered = { ...article };
  const contentFormat = article.contentFormat || 'HTML';
  if (contentFormat === 'MARKDOWN') {
    delivered.renderedContent = await renderArticleMarkdown(article.content);
  } else {
    delivered.content = sanitizeArticleContent(article.content, contentFormat);
  }
  return delivered;
}

module.exports = {
  sanitizeArticleHtml,
  sanitizeArticleContent,
  sanitizeArticleForDelivery,
};
