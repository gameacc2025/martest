<script setup>
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: 'تأیید عملیات' },
  message: String,
  confirmLabel: { type: String, default: 'تأیید' },
  cancelLabel: { type: String, default: 'انصراف' },
  loading: Boolean,
  danger: { type: Boolean, default: true },
})
const emit = defineEmits(['update:modelValue', 'confirm', 'cancel'])

const dialogRef = ref(null)
const cancelButtonRef = ref(null)
let previouslyFocusedElement = null

function restoreFocus() {
  if (previouslyFocusedElement?.isConnected) previouslyFocusedElement.focus()
  previouslyFocusedElement = null
}

async function focusDialog() {
  await nextTick()
  if (!props.modelValue) return
  ;(cancelButtonRef.value || dialogRef.value)?.focus()
}

watch(
  () => props.modelValue,
  async (isOpen, wasOpen) => {
    if (isOpen) {
      if (!wasOpen) previouslyFocusedElement = document.activeElement
      await focusDialog()
    } else if (wasOpen) {
      await nextTick()
      restoreFocus()
    }
  },
  { immediate: true },
)

function close() {
  emit('update:modelValue', false)
  emit('cancel')
}

function handleKeydown(event) {
  if (event.key === 'Escape') {
    event.preventDefault()
    if (props.loading) return
    close()
    return
  }

  if (event.key !== 'Tab') return

  const focusable = dialogRef.value?.querySelectorAll(
    'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  )
  const items = Array.from(focusable || []).filter((element) => !element.hasAttribute('hidden') && element.getAttribute('aria-hidden') !== 'true')

  if (!items.length) {
    event.preventDefault()
    dialogRef.value?.focus()
    return
  }

  const first = items[0]
  const last = items[items.length - 1]
  if (event.shiftKey && (document.activeElement === first || !dialogRef.value.contains(document.activeElement))) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && (document.activeElement === last || !dialogRef.value.contains(document.activeElement))) {
    event.preventDefault()
    first.focus()
  }
}

onBeforeUnmount(restoreFocus)
</script>

<template>
  <Teleport to="body">
    <div v-if="modelValue" class="backdrop" @click.self="!loading && close()">
      <section
        ref="dialogRef"
        class="dialog"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        :aria-busy="loading ? 'true' : 'false'"
        tabindex="-1"
        @keydown="handleKeydown"
      >
        <header>
          <h3>{{ title }}</h3>
          <button type="button" aria-label="بستن" :disabled="loading" @click="close">×</button>
        </header>
        <p v-if="message">{{ message }}</p>
        <slot />
        <footer>
          <button ref="cancelButtonRef" type="button" class="cancel" :disabled="loading" @click="close">{{ cancelLabel }}</button>
          <button type="button" :class="{ danger }" :disabled="loading" @click="emit('confirm')">
            {{ loading ? 'در حال انجام…' : confirmLabel }}
          </button>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.backdrop{position:fixed;inset:0;z-index:1300;display:grid;place-items:center;padding:20px;background:rgba(10,22,37,.6)}
.dialog{width:min(100%,430px);padding:19px;border-radius:7px;background:var(--tm-surface,var(--ds-color-surface,#fff));box-shadow:0 18px 55px rgba(10,22,37,.2);direction:rtl}
.dialog header,.dialog footer{display:flex;align-items:center;justify-content:space-between;gap:10px}
.dialog h3{margin:0;font-size:15px}
.dialog header button{border:0;background:none;font-size:22px;cursor:pointer}
.dialog header button:focus-visible,.dialog footer button:focus-visible{outline:3px solid var(--ds-color-focus,#0891B2);outline-offset:2px}
.dialog p{color:var(--tm-muted,var(--ds-text-secondary,#536B83));font-size:12px;line-height:1.9}
.dialog footer{justify-content:flex-start;margin-top:18px}
.dialog footer button{min-height:36px;padding:0 13px;border:0;border-radius:4px;font:inherit;font-size:11px;cursor:pointer}
.dialog footer button:disabled,.dialog header button:disabled{cursor:not-allowed;opacity:.65}
.cancel{background:var(--ds-surface-secondary,#F1F5F9);color:var(--ds-text-primary,#102A43)}
.danger{background:#DC2626;color:#fff}
</style>
