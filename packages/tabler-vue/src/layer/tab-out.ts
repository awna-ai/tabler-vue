import { nextTick } from 'vue'
import { tabbableCandidates } from './focus.js'

// A radio group is one tab stop, so its other buttons stand at the same boundary.
export function sameRadioGroup(focused: Element | null, boundary: Element | undefined): boolean {
  return (
    focused instanceof HTMLInputElement &&
    focused.type === 'radio' &&
    boundary instanceof HTMLInputElement &&
    boundary.type === 'radio' &&
    focused.name !== '' &&
    focused.name === boundary.name &&
    focused.form === boundary.form
  )
}

// Whether this Tab takes focus out of `content`: past its last stop, before its first, or off content itself.
export function tabLeaves(event: KeyboardEvent, content: HTMLElement): boolean {
  const candidates = tabbableCandidates(content, true)
  const focused = document.activeElement
  if (candidates.length === 0 || (event.shiftKey && focused === content)) return true
  const boundary = event.shiftKey ? candidates[0] : candidates[candidates.length - 1]
  return focused === boundary || sameRadioGroup(focused, boundary)
}

// Keep the remembered destination local to the overlay that is closing.
export function useTabOut(isOpen: () => boolean) {
  let target: HTMLElement | SVGElement | undefined

  function trapTabOut(
    event: KeyboardEvent,
    content: HTMLElement,
    trigger: HTMLElement | null | undefined,
    close: () => void,
  ): void {
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return
    target = undefined
    if (!trigger) return
    const dialog = trigger.closest<HTMLElement>('[role="dialog"]')
    const container = dialog && dialog !== content ? dialog : document.body
    // Reka's body-edge sentinels are infrastructure, not destinations in the page's tab sequence.
    const candidates = tabbableCandidates(container, true).filter(
      (node) => !content.contains(node) && !node.hasAttribute('data-reka-focus-guard'),
    )
    const triggerIndex = candidates.indexOf(trigger)
    const next =
      triggerIndex >= 0
        ? candidates[triggerIndex + 1]
        : candidates.find(
            (node) =>
              !trigger.contains(node) &&
              (trigger.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
          )
    target = event.shiftKey ? trigger : (next ?? trigger)
    event.preventDefault()
    close()
    void nextTick(() => {
      if (isOpen()) target = undefined
    })
  }

  function restoreAfterTabOut(event: Event): boolean {
    if (!target) return false
    event.preventDefault()
    const destination = target
    target = undefined
    destination.focus()
    return true
  }

  return { trapTabOut, restoreAfterTabOut }
}
