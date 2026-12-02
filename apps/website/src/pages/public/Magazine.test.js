import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import Magazine from './Magazine.vue'

const { route, router, cmsStore } = vi.hoisted(() => {
  const article = {
    id: 1,
    slug: 'safe-article',
    title: 'مقاله آزمایشی',
    excerpt: 'چکیده مقاله',
    content: '<p>محتوای امن</p><script>alert(1)</script>',
    contentFormat: 'HTML',
    status: 'PUBLISHED',
    categories: [{ category: { name: 'فایبر نوری' } }],
  }
  return {
    route: { params: {} },
    router: { push: vi.fn(), replace: vi.fn() },
    cmsStore: {
      publishedArticles: [article],
      publishedCategories: [],
      publishedTags: [],
      fetchArticles: vi.fn().mockResolvedValue(undefined),
      fetchCategories: vi.fn().mockResolvedValue([]),
      fetchTags: vi.fn().mockResolvedValue([]),
      fetchArticleBySlug: vi.fn().mockResolvedValue(article),
      fetchArticleByPreviewToken: vi.fn().mockResolvedValue({ ...article, status: 'DRAFT' }),
    },
  }
})

vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => router,
}))

vi.mock('../../stores/cms', () => ({
  useCmsStore: () => cmsStore,
}))

function mountMagazine() {
  return mount(Magazine, {
    global: {
      stubs: {
        RouterLink: {
          props: ['to'],
          template: '<a><slot /></a>',
        },
      },
    },
  })
}

describe('Website Magazine article navigation and safe content', () => {
  let wrapper

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    route.params = {}
    router.push.mockClear()
    router.replace.mockClear()
    cmsStore.fetchArticles.mockClear()
    cmsStore.fetchCategories.mockClear()
    cmsStore.fetchTags.mockClear()
    cmsStore.fetchArticleBySlug.mockClear()
    cmsStore.fetchArticleByPreviewToken.mockClear()
  })

  it('navigates to the slug route when a visitor opens an article card', async () => {
    wrapper = mountMagazine()
    await flushPromises()

    await wrapper.find('.mag-featured-card').trigger('click')

    expect(router.push).toHaveBeenCalledWith({
      name: 'mag-article',
      params: { slug: 'safe-article' },
    })
  })

  it('loads a direct article URL and renders sanitized article HTML', async () => {
    route.params.slug = 'safe-article'
    wrapper = mountMagazine()
    await flushPromises()

    expect(cmsStore.fetchArticleBySlug).toHaveBeenCalledWith('safe-article')
    expect(wrapper.find('.mag-article-detail').exists()).toBe(true)
    expect(wrapper.find('.mag-article-prose').text()).toContain('محتوای امن')
    expect(wrapper.find('.mag-article-prose').html()).not.toContain('<script')
    expect(wrapper.find('.mag-article-prose').html()).not.toContain('alert(1)')
  })

  it('loads draft content through the preview-token route without exposing script payloads', async () => {
    route.params.token = 'a'.repeat(64)
    wrapper = mountMagazine()
    await flushPromises()

    expect(cmsStore.fetchArticleByPreviewToken).toHaveBeenCalledWith('a'.repeat(64))
    expect(wrapper.find('.mag-article-detail').exists()).toBe(true)
    expect(wrapper.find('.mag-article-prose').text()).toContain('محتوای امن')
    expect(wrapper.find('.mag-article-prose').html()).not.toContain('<script')
    expect(wrapper.find('.mag-article-prose').html()).not.toContain('alert(1)')
  })
})
