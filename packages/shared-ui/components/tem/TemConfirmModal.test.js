import { afterEach, describe, expect, it } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import TemConfirmModal from './TemConfirmModal.vue'

describe('TemConfirmModal accessibility', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('moves focus into the dialog, traps Tab in both directions and restores focus on close', async () => {
    const opener = document.createElement('button')
    opener.textContent = 'Open confirmation'
    document.body.append(opener)
    opener.focus()

    const wrapper = mount(TemConfirmModal, {
      attachTo: document.body,
      props: { modelValue: false, title: 'حذف مورد' },
    })

    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    const dialog = document.body.querySelector('[role="dialog"]')
    const closeButton = dialog.querySelector('[aria-label="بستن"]')
    const cancelButton = dialog.querySelector('.cancel')
    const confirmButton = dialog.querySelector('footer button:last-child')

    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(document.activeElement).toBe(cancelButton)

    confirmButton.focus()
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    expect(document.activeElement).toBe(closeButton)

    closeButton.focus()
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }))
    expect(document.activeElement).toBe(confirmButton)

    await wrapper.setProps({ modelValue: false })
    await flushPromises()
    expect(document.activeElement).toBe(opener)
    wrapper.unmount()
  })

  it('closes on Escape and announces a pending confirmation while disabling dismiss actions', async () => {
    const wrapper = mount(TemConfirmModal, {
      attachTo: document.body,
      props: { modelValue: true, loading: true, title: 'در حال ثبت' },
    })
    await flushPromises()

    const dialog = document.body.querySelector('[role="dialog"]')
    expect(dialog.getAttribute('aria-busy')).toBe('true')
    expect(dialog.querySelector('[aria-label="بستن"]').disabled).toBe(true)
    expect(dialog.querySelector('.cancel').disabled).toBe(true)
    expect(dialog.querySelector('footer button:last-child').disabled).toBe(true)

    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    wrapper.unmount()
  })

  it('emits the controlled close and cancel events for Escape when idle', async () => {
    const wrapper = mount(TemConfirmModal, {
      attachTo: document.body,
      props: { modelValue: true },
    })
    await flushPromises()

    document.body.querySelector('[role="dialog"]').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )

    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    expect(wrapper.emitted('cancel')).toHaveLength(1)
    wrapper.unmount()
  })
})
