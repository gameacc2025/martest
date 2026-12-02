import { afterEach, describe, expect, it } from 'vitest';
import { applyArticleSeo } from './articleSeo';

describe('Magazine article SEO metadata', () => {
  afterEach(() => {
    document.head.querySelectorAll('meta[name="description"], meta[name="robots"], link[rel="canonical"]').forEach((element) => element.remove());
    document.title = '';
  });

  it('applies editorial title, description and a valid canonical URL', () => {
    applyArticleSeo({
      title: 'عنوان مقاله',
      metaTitle: 'عنوان سئو',
      excerpt: 'چکیده',
      metaDescription: 'توضیحات سئو',
      canonicalUrl: 'https://content.example.com/guide',
      isIndexable: true,
      slug: 'fiber-guide',
    }, { baseUrl: 'https://market.example.com' });

    expect(document.title).toBe('عنوان سئو');
    expect(document.head.querySelector('meta[name="description"]').content).toBe('توضیحات سئو');
    expect(document.head.querySelector('meta[name="robots"]').content).toBe('index,follow');
    expect(document.head.querySelector('link[rel="canonical"]').href).toBe('https://content.example.com/guide');
  });

  it('marks preview content as noindex and removes canonical metadata', () => {
    applyArticleSeo({
      title: 'پیش‌نویس',
      excerpt: 'پیش‌نمایش',
      isIndexable: true,
      slug: 'draft-article',
    }, { isPreview: true, baseUrl: 'https://market.example.com' });

    expect(document.head.querySelector('meta[name="robots"]').content).toBe('noindex,nofollow');
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  });

  it('rejects unsafe canonical protocols and falls back to the article route', () => {
    applyArticleSeo({
      title: 'مقاله',
      isIndexable: false,
      canonicalUrl: 'javascript:alert(1)',
      slug: 'safe-slug',
    }, { baseUrl: 'https://market.example.com' });

    expect(document.head.querySelector('meta[name="robots"]').content).toBe('noindex,nofollow');
    expect(document.head.querySelector('link[rel="canonical"]').href).toBe('https://market.example.com/magazine/safe-slug');
  });
});
