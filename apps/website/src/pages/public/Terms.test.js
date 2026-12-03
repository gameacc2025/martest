import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import Terms from './Terms.vue'

const { pageFixtures } = vi.hoisted(() => ({
  pageFixtures: {
    terms: {
      contentFormat: 'HTML',
      content: '<h2 id="terms-usage">شرایط استفاده</h2><p>با استفاده از خدمات ما، شما موافقت خود را با شرایط و قوانین زیر اعلام میکنید.</p><p>شما مسئول حفظ محرمانگی اطلاعات حساب کاربری خود هستید.</p>',
    },
    privacy: {
      contentFormat: 'HTML',
      content: '<h2 id="terms-privacy">سیاست حریم خصوصی</h2><p>این اطلاعات شامل نام، ایمیل، شماره تلفن و سایر اطلاعات تماس میباشد.</p><p>ما اطلاعات شما را به اشخاص ثالث بدون رضایت شما منتقل نخواهیم کرد.</p><p>هیچ روش انتقال اطلاعات در اینترنت 100% امن نیست.</p><p>توصیه میکنیم به طور منظم این صفحه را بررسی کنید.</p>',
    },
  },
}))
vi.mock('../../stores/cms', () => ({
  useCmsStore: () => ({
    fetchPageBySlug: vi.fn(async (slug) => pageFixtures[slug]),
  }),
}))

const mountTerms = async () => { const wrapper = mount(Terms, {
  global: {
    stubs: {
      RouterLink: {
        props: ['to'],
        template: '<a :href="typeof to === \'string\' ? to : to.name"><slot /></a>',
      },
    },
  },
}); await flushPromises(); return wrapper }

describe('Website Terms and Privacy page', () => {
  let wrapper

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
  })

  it('renders the legal page using the shared design system and RTL semantics', async () => {
    wrapper = await mountTerms()

    expect(wrapper.find('main[dir="rtl"][aria-labelledby="terms-title"]').exists()).toBe(true)
    expect(wrapper.find('#terms-title').text()).toBe('قوانین و حریم خصوصی')
    expect(wrapper.findAll('.terms-section')).toHaveLength(2)
    expect(wrapper.find('.terms-breadcrumb a').attributes('href')).toBe('home')
  })

  it('preserves the existing terms and privacy sections and their meaning', async () => {
    wrapper = await mountTerms()
    const content = wrapper.text()

    for (const phrase of [
      'با استفاده از خدمات ما، شما موافقت خود را با شرایط و قوانین زیر اعلام میکنید.',
      'شما مسئول حفظ محرمانگی اطلاعات حساب کاربری خود هستید',
      'این اطلاعات شامل نام، ایمیل، شماره تلفن و سایر اطلاعات تماس میباشد.',
      'ما اطلاعات شما را به اشخاص ثالث بدون رضایت شما منتقل نخواهیم کرد',
      'هیچ روش انتقال اطلاعات در اینترنت 100% امن نیست',
      'توصیه میکنیم به طور منظم این صفحه را بررسی کنید',
    ]) {
      expect(content).toContain(phrase)
    }
  })

  it('does not introduce unsupported legal, security, or compliance claims', async () => {
    wrapper = await mountTerms()
    const content = wrapper.text()

    expect(content).not.toContain('گواهینامه امنیتی')
    expect(content).not.toContain('ذخیره‌سازی اطلاعات تا')
    expect(content).not.toContain('مطابق GDPR')
  })

  it('uses semantic section headings and token-based styling', async () => {
    wrapper = await mountTerms()

    expect(wrapper.find('#terms-content-title').element.tagName).toBe('H2')
    expect(wrapper.find('#privacy-content-title').element.tagName).toBe('H2')
    expect(wrapper.find('header.terms-hero h1#terms-title').exists()).toBe(true)
    expect(wrapper.find('.terms-section.ds-card').exists()).toBe(true)
  })

  it('removes executable HTML from CMS terms and privacy content', async () => {
    const original = pageFixtures.terms.content
    pageFixtures.terms.content = '<h2>شرایط امن</h2><p onclick="alert(1)">متن سالم</p><script>alert(2)</script><img src=x onerror="alert(3)">'
    try {
      wrapper = await mountTerms()
      const rendered = wrapper.find('.terms-section').html()
      expect(rendered).toContain('<h2>شرایط امن</h2>')
      expect(rendered).toContain('متن سالم')
      expect(rendered).not.toMatch(/onclick|onerror|<script|alert/i)
    } finally {
      pageFixtures.terms.content = original
    }
  })

})

