import { describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

vi.mock('vue-router', () => ({
  useRoute: () => ({ name: null }),
}))

import DashboardSidebar from './DashboardSidebar.vue'

describe('DashboardSidebar planned roadmap entries', () => {
  it('renders planned modules as disabled text, never as navigation links', () => {
    const wrapper = mount(DashboardSidebar, {
      props: {
        menuItems: [{
          section: 'ماژول‌های آینده',
          items: [{
            title: 'مدیریت ارتباط با مشتری (CRM)',
            icon: 'pi pi-address-book',
            planned: true,
            badge: { value: 'آینده', severity: 'secondary' },
          }],
        }],
      },
      global: {
        stubs: {
          BrandMark: true,
          Badge: true,
          RouterLink: true,
        },
        directives: {
          tooltip: () => {},
        },
      },
    })

    const planned = wrapper.find('.dash-sidebar-link--planned')
    expect(planned.exists()).toBe(true)
    expect(planned.element.tagName).toBe('SPAN')
    expect(planned.attributes('aria-disabled')).toBe('true')
    expect(planned.text()).toContain('مدیریت ارتباط با مشتری (CRM)')
    expect(wrapper.find('a.dash-sidebar-link--planned').exists()).toBe(false)
    expect(wrapper.find('button.dash-sidebar-link--planned').exists()).toBe(false)
  })
})

describe('DashboardSidebar mobile drawer semantics', () => {
  it('exposes the open mobile navigation as a modal dialog', () => {
    const wrapper = mount(DashboardSidebar, {
      props: { mobileOpen: true, menuItems: [] },
      global: {
        stubs: { BrandMark: true, Badge: true, RouterLink: true },
        directives: { tooltip: () => {} },
      },
    })

    expect(wrapper.find('aside').attributes('role')).toBe('dialog')
    expect(wrapper.find('aside').attributes('aria-modal')).toBe('true')
    expect(wrapper.find('aside').attributes('aria-label')).toBe('منوی ناوبری پنل')
  })
})


describe('DashboardSidebar mobile drawer focus management', () => {
  it('traps mobile drawer Tab navigation and restores focus to its opener', async () => {
    const opener = document.createElement('button')
    opener.textContent = 'Open navigation'
    document.body.append(opener)
    opener.focus()

    const wrapper = mount(DashboardSidebar, {
      attachTo: document.body,
      props: {
        mobileOpen: false,
        menuItems: [{
          section: 'ناوبری',
          items: [
            { title: 'گروه اول', icon: 'pi pi-home', children: [] },
            { title: 'گروه دوم', icon: 'pi pi-cog', children: [] },
          ],
        }],
      },
      global: {
        stubs: { BrandMark: true, Badge: true, RouterLink: true },
        directives: { tooltip: () => {} },
      },
    })

    await wrapper.setProps({ mobileOpen: true })
    await flushPromises()

    const sidebar = wrapper.find('aside').element
    const [first, last] = sidebar.querySelectorAll('button:not([disabled])')
    expect(document.activeElement).toBe(first)

    last.focus()
    sidebar.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    expect(document.activeElement).toBe(first)

    first.focus()
    sidebar.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }))
    expect(document.activeElement).toBe(last)

    await wrapper.setProps({ mobileOpen: false })
    await flushPromises()
    expect(document.activeElement).toBe(opener)
    wrapper.unmount()
  })
})

describe('DashboardSidebar actions', () => {
  it('does not render a second collapse control or a product creation action', () => {
    const wrapper = mount(DashboardSidebar, {
      props: {
        menuItems: [],
      },
      global: {
        stubs: { BrandMark: true, Badge: true, RouterLink: true },
        directives: { tooltip: () => {} },
      },
    })

    expect(wrapper.find('.dash-sidebar-collapse-btn').exists()).toBe(false)
    expect(wrapper.find('.dash-sidebar-cta').exists()).toBe(false)
  })
})
