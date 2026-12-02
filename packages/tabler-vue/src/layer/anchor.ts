import { onMounted, onUpdated, ref, shallowRef } from 'vue'

// Reka's as-child Primitive renders the slotted element itself, so the Primitive's $el is that element. A trigger
// that swaps its root element in its own render does not update this component, so a caller that acts on the
// trigger in an event (the popover's outside press, focus return and Tab out) syncs first.
export function useSlottedElement() {
  const host = ref<{ $el: unknown } | null>(null)
  const element = shallowRef<HTMLElement | null>(null)
  function sync(): HTMLElement | null {
    const found = host.value?.$el
    element.value = typeof HTMLElement !== 'undefined' && found instanceof HTMLElement ? found : null
    return element.value
  }
  onMounted(sync)
  onUpdated(sync)
  return { host, element, sync }
}
