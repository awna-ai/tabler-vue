import { onBeforeUnmount, watch } from 'vue'

interface EscapeEntry {
  element: () => HTMLElement | null
  close: () => void
}

// Shown floating overlays, oldest first: Escape closes only the newest, which sits on top.
const stack: EscapeEntry[] = []

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented) return
  const top = stack[stack.length - 1]
  if (!top) return
  // A Reka layer opened inside the overlay (a menu, a panel) takes its own Escape later, on the window.
  const element = top.element()
  const layer = event.target instanceof Element ? event.target.closest('[data-dismissable-layer]') : null
  if (element && layer && element.contains(layer)) return
  // Prevented, so an enclosing Reka dialog, which listens on the window, stays open.
  event.preventDefault()
  top.close()
}

export function useEscapeLayer(
  active: () => boolean,
  element: () => HTMLElement | null,
  close: () => void,
): void {
  const entry: EscapeEntry = { element, close }
  function remove() {
    const index = stack.indexOf(entry)
    if (index < 0) return
    stack.splice(index, 1)
    if (stack.length === 0) document.removeEventListener('keydown', onKeydown)
  }
  watch(
    active,
    (on) => {
      remove()
      if (!on) return
      if (stack.length === 0) document.addEventListener('keydown', onKeydown)
      stack.push(entry)
    },
    { immediate: true },
  )
  onBeforeUnmount(remove)
}
