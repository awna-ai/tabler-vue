<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { switchIconVariants, type SwitchIconVariant } from '../tokens/switch-icon.js'
import { loadSwitchIcon, type TSwitchIconToggleEvent } from '../widgets/switch-icon.js'
import { useTablerWidget } from '../widgets/use-tabler-widget.js'

const props = withDefaults(
  defineProps<{
    /** The button's accessible name; the icons carry no text. */
    label: string
    variant?: SwitchIconVariant | undefined
    disabled?: boolean | undefined
  }>(),
  { variant: undefined, disabled: false },
)
const model = defineModel<boolean>({ default: false })
const emit = defineEmits<{
  toggle: [event: TSwitchIconToggleEvent]
  'load-error': [reason: unknown]
}>()
defineSlots<{ off?: () => unknown; on?: () => unknown }>()

const button = useTemplateRef<HTMLButtonElement>('button')
const variantClass = computed(() =>
  props.variant !== undefined && Object.hasOwn(switchIconVariants, props.variant)
    ? switchIconVariants[props.variant]
    : undefined,
)
const { error } = useTablerWidget(loadSwitchIcon, button, {})
watch(error, (reason) => {
  if (reason !== undefined) emit('load-error', reason)
})

// Tabler's widget switches the classes itself, then fires `change`. The model follows it; once the parent has had its
// say, the button shows the model again, so a parent that rejects a switch wins.
function sync(): void {
  const element = button.value
  if (!element) return
  element.classList.toggle('active', model.value)
  element.setAttribute('aria-pressed', String(model.value))
}
// Tabler marks a held switch with a class it sets itself, which a re-render would overwrite; the component renders
// that state from its own record of the hold, so Tabler's `isLoading` (read from the class) stays true until the
// promise settles.
const holds = shallowRef(0)
// Tabler holds a switch on the last promise any listener passes to `wait()`, unless a listener cancels; it reads both
// once its event has gone through every listener. So a capture listener, which runs first, records every `wait()` on
// the event, and the hold is counted after the dispatch has ended.
function onToggleCapture(event: Event): void {
  const toggle = event as Event & TSwitchIconToggleEvent
  const wait = toggle.wait.bind(toggle)
  const cancel = toggle.preventDefault.bind(toggle)
  // A call once the dispatch has ended (after an `await`) is one Tabler never reads, so it is not recorded.
  const dispatching = () => toggle.eventPhase !== Event.NONE
  let held: Promise<unknown> | undefined
  // An ancestor's capture listener runs first; a cancel it made then already stands.
  let cancelled = toggle.defaultPrevented
  toggle.wait = (promise) => {
    if (dispatching()) held = promise
    wait(promise)
  }
  toggle.preventDefault = () => {
    if (dispatching()) cancelled = true
    cancel()
  }
  // The legacy `returnValue = false` cancels too; route it through the same record.
  Object.defineProperty(toggle, 'returnValue', {
    configurable: true,
    get: () => !toggle.defaultPrevented,
    set: (value: boolean) => {
      if (!value) toggle.preventDefault()
    },
  })
  queueMicrotask(() => {
    if (!held || cancelled) return
    holds.value++
    const release = () => {
      holds.value--
    }
    held.then(release, release)
  })
}
function onToggle(event: Event): void {
  const toggle = event as Event & TSwitchIconToggleEvent
  emit('toggle', {
    active: toggle.active,
    preventDefault: () => {
      toggle.preventDefault()
    },
    wait: (promise) => {
      toggle.wait(promise)
    },
  })
}
function onChange(event: Event): void {
  model.value = (event as Event & { active: boolean }).active
  void nextTick(sync)
}
onMounted(() => {
  button.value?.addEventListener('toggle.bs.switch-icon', onToggleCapture, { capture: true })
  button.value?.addEventListener('toggle.bs.switch-icon', onToggle)
  button.value?.addEventListener('change.bs.switch-icon', onChange)
})
onBeforeUnmount(() => {
  button.value?.removeEventListener('toggle.bs.switch-icon', onToggleCapture, { capture: true })
  button.value?.removeEventListener('toggle.bs.switch-icon', onToggle)
  button.value?.removeEventListener('change.bs.switch-icon', onChange)
})
</script>

<template>
  <button
    ref="button"
    type="button"
    class="switch-icon"
    :class="[variantClass, { active: model, 'switch-icon-loading': holds > 0 }]"
    :aria-label="label"
    :aria-pressed="model ? 'true' : 'false'"
    :aria-busy="holds > 0 ? 'true' : undefined"
    :disabled="disabled"
  >
    <span class="switch-icon-a"><slot name="off" /></span>
    <span class="switch-icon-b"><slot name="on" /></span>
  </button>
</template>
