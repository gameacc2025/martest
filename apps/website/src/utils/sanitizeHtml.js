const ALLOWED_TAGS = new Set([
  'a', 'b', 'blockquote', 'br', 'caption', 'code', 'dd', 'del', 'div', 'dl', 'dt',
  'em', 'figcaption', 'figure', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr',
  'i', 'img', 'li', 'ol', 'p', 'pre', 's', 'small', 'span', 'strong', 'sub',
  'sup', 'table', 'tbody', 'td', 'th', 'thead', 'tr', 'u', 'ul',
]);

const DROP_CONTENT_TAGS = new Set([
  'audio', 'button', 'embed', 'form', 'iframe', 'input', 'link', 'math', 'meta',
  'object', 'option', 'script', 'select', 'source', 'style', 'svg', 'template',
  'textarea', 'video',
]);

const ALLOWED_ATTRIBUTES = new Set([
  'alt', 'colspan', 'height', 'href', 'rel', 'rowspan', 'src', 'target', 'title', 'width',
]);

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeUrl(value, attribute) {
  // Browsers normalize backslashes as slashes for special URL schemes. Reject
  // them before classifying relative URLs to prevent //host bypasses such as /\\evil.example.
  const url = String(value || '').trim().replace(/[\u0000-\u0020\u007f]+/g, '');
  if (!url || url.includes('\\')) return false;
  if (attribute === 'href' && url.startsWith('#')) return true;
  if (url.startsWith('//')) return false;
  if (url.startsWith('/') || url.startsWith('./') || url.startsWith('../')) return true;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return true;
    return attribute === 'href' && parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}
function sanitizeElement(element) {
  for (const child of [...element.children]) sanitizeElement(child);

  const tag = element.tagName.toLowerCase();
  if (DROP_CONTENT_TAGS.has(tag)) {
    element.remove();
    return;
  }
  if (!ALLOWED_TAGS.has(tag)) {
    element.replaceWith(...element.childNodes);
    return;
  }

  for (const attribute of [...element.attributes]) {
    const name = attribute.name.toLowerCase();
    if (!ALLOWED_ATTRIBUTES.has(name)) {
      element.removeAttribute(attribute.name);
      continue;
    }
    if ((name === 'href' || name === 'src') && !isSafeUrl(attribute.value, name)) {
      element.removeAttribute(attribute.name);
    } else if ((name === 'colspan' || name === 'rowspan' || name === 'width' || name === 'height')
      && !/^\d{1,4}$/.test(attribute.value)) {
      element.removeAttribute(attribute.name);
    } else if (name === 'target' && !['_blank', '_self'].includes(attribute.value)) {
      element.removeAttribute(attribute.name);
    }
  }

  if (tag === 'a' && element.getAttribute('target') === '_blank') {
    element.setAttribute('rel', 'noopener noreferrer');
  }
}

export function sanitizeHtml(input) {
  if (typeof input !== 'string' || !input) return '';
  if (typeof DOMParser === 'undefined') return escapeHtml(input);

  const parsed = new DOMParser().parseFromString(input, 'text/html');
  for (const child of [...parsed.body.children]) sanitizeElement(child);
  return parsed.body.innerHTML;
}

export function renderArticleContent(article) {
  if (!article) return '';
  const content = typeof article.content === 'string'
    ? article.content
    : article.content == null ? '' : JSON.stringify(article.content);

  if (typeof article.renderedContent === 'string') return sanitizeHtml(article.renderedContent);
  if (article.contentFormat === 'HTML') return sanitizeHtml(content);
  return escapeHtml(content).replace(/\r?\n/g, '<br>');
}
