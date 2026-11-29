import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const { routerPush } = vi.hoisted(() => ({ routerPush: vi.fn() }))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: routerPush }),
}))

import MegaMenu from './MegaMenu.vue'

describe('MegaMenu', () => {
  beforeEach(() => {
    routerPush.mockReset()
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('opens the menu and navigates to the selected category using the existing route contract', async () => {
    const wrapper = mount(MegaMenu, {
      attachTo: document.body,
      props: {
        categories: [
          {
            id: 12,
            slug: 'fiber-optics',
            nameFa: 'فیبر نوری',
            subcategories: [{ id: 13, slug: 'cables', nameFa: 'کابل' }],
          },
        ],
      },
    })

    await wrapper.find('.mega-trigger').trigger('click')
    expect(wrapper.find('.mega-dropdown').isVisible()).toBe(true)

    expect(wrapper.find('.mega-trigger .pi-bars').exists()).toBe(false)
    expect(wrapper.find('.mega-trigger .pi-chevron-down').exists()).toBe(false)
    expect(wrapper.find('.mega-cat-icon').exists()).toBe(true)
    await wrapper.find('.mega-cat-item').trigger('click')
    await flushPromises()

    expect(routerPush).toHaveBeenCalledWith({
      name: 'products',
      query: { category: '12' },
    })
    wrapper.unmount()
  })

  it('routes a selected subcategory through the numeric category filter accepted by ProductListing', async () => {
    const wrapper = mount(MegaMenu, {
      attachTo: document.body,
      props: { categories: [{ id: 20, nameFa: 'شبکه', subcategories: [{ id: 21, nameFa: 'سوئیچ' }] }] },
    })
    await wrapper.find('.mega-trigger').trigger('click')
    await wrapper.find('.mega-cat-item').trigger('mouseenter')
    await wrapper.find('.mega-subcat-item').trigger('click')
    expect(routerPush).toHaveBeenCalledWith({ name: 'products', query: { category: '21' } })
    wrapper.unmount()
  })

  it('closes on Escape and restores focus to the menu trigger', async () => {
    const wrapper = mount(MegaMenu, {
      attachTo: document.body,
      props: { categories: [{ id: 1, nameFa: 'شبکه', subcategories: [] }] },
    })
    const trigger = wrapper.find('.mega-trigger')
    await trigger.trigger('click')
    expect(wrapper.find('.mega-dropdown').exists()).toBe(true)

    const category = wrapper.find('.mega-cat-item')
    category.element.focus()
    await wrapper.find('.mega-menu-wrapper').trigger('keydown.esc')

    expect(wrapper.find('.mega-dropdown').exists()).toBe(false)
    expect(document.activeElement).toBe(trigger.element)
    wrapper.unmount()
  })

  it('closes when a click occurs outside the menu', async () => {
    const wrapper = mount(MegaMenu, {
      attachTo: document.body,
      props: { categories: [{ id: 1, slug: 'network', nameFa: 'شبکه', subcategories: [] }] },
    })

    await wrapper.find('.mega-trigger').trigger('click')
    expect(wrapper.find('.mega-dropdown').isVisible()).toBe(true)

    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()
    expect(wrapper.find('.mega-dropdown').exists()).toBe(false)
    wrapper.unmount()
  })
})
