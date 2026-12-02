const DEFAULT_TITLE = 'مجله تخصصی تجهیزات شبکه و مخابرات';
const DEFAULT_DESCRIPTION = 'راهنمای خرید، آموزش فنی و نکته‌های کاربردی برای انتخاب و تأمین هوشمندانه تجهیزات.';

function setMeta(name, content) {
  let element = document.head.querySelector(`meta[name="${name}"]`);
  if (!content) {
    element?.remove();
    return;
  }
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute('name', name);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function setCanonical(value, baseUrl) {
  let element = document.head.querySelector('link[rel="canonical"]');
  if (!value) {
    element?.remove();
    return;
  }

  let url;
  try {
    url = new URL(value, baseUrl);
  } catch {
    element?.remove();
    return;
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    element?.remove();
    return;
  }

  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', 'canonical');
    document.head.appendChild(element);
  }
  element.setAttribute('href', url.href);
}

export function applyArticleSeo(article, {
  isPreview = false,
  baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://example.invalid',
} = {}) {
  if (typeof document === 'undefined') return;

  if (!article) {
    document.title = DEFAULT_TITLE;
    setMeta('description', DEFAULT_DESCRIPTION);
    setMeta('robots', 'index,follow');
    setCanonical('/magazine', baseUrl);
    return;
  }

  document.title = String(article.metaTitle || article.title || DEFAULT_TITLE).trim();
  setMeta('description', String(article.metaDescription || article.excerpt || '').trim());
  setMeta('robots', isPreview || article.isIndexable === false ? 'noindex,nofollow' : 'index,follow');

  const fallbackCanonical = article.slug
    ? `/magazine/${encodeURIComponent(article.slug)}`
    : '/magazine';
  setCanonical(isPreview ? null : (article.canonicalUrl || fallbackCanonical), baseUrl);
}
