import { inject, onBeforeUnmount, onMounted, provide, ref, watch, type Ref } from 'vue'
import { tabbableCandidates } from './focus.js'
import {
  clearDeferredReturns,
  contains,
  deferReturn,
  entriesAbove,
  modalStackKey,
  push,
  pushCount,
  remove,
  takeDeferredReturns,
  top,
  type Entry,
} from './modal-stack.js'

interface ModalLayerOptions {
  open: Ref<boolean>
  wrapper: Ref<HTMLElement | null>
  dialog: Readonly<Ref<HTMLElement | null>>
  initialFocus: () => string | HTMLElement | null | undefined
  enabled?: () => boolean
}

// The enabled mode is sampled per opening; changing it while open applies next time.
export function useModalLayer({
  open,
  wrapper,
  dialog: dialogRef,
  initialFocus,
  enabled = () => true,
}: ModalLayerOptions) {
  let enabledForOpen = enabled()
  const depth = ref(0)
  const entry: Entry = {
    wrapper,
    dialog: dialogRef,
    depth,
    parent: inject(modalStackKey, undefined),
  }
  provide(modalStackKey, entry)
  onMounted(() => {
    if (open.value && enabled()) push(entry)
  })

  let unmounting = false
  let aboveOnClose: Entry[] = []
  let generationOnClose = 0
  let opener: HTMLElement | SVGElement | null = null
  watch(
    open,
    (isOpen) => {
      if (typeof document === 'undefined') return
      if (isOpen) {
        enabledForOpen = enabled()
        if (!enabledForOpen) return
        aboveOnClose = []
        const active = document.activeElement
        opener ??=
          active !== document.body && (active instanceof HTMLElement || active instanceof SVGElement)
            ? active
            : null
        push(entry)
      } else {
        aboveOnClose = entriesAbove(entry)
        generationOnClose = pushCount()
        remove(entry)
      }
    },
    { flush: 'pre' },
  )

  function returnFocus(event: Event) {
    if (!enabledForOpen) return
    event.preventDefault()
    if (open.value && !unmounting) return
    const generation = generationOnClose
    setTimeout(() => {
      restoreFocus(generation)
    }, 0)
  }

  function restoreFocus(generation: number) {
    if (open.value && !unmounting) return
    const target = opener
    opener = null
    if (pushCount() !== generation) {
      deferReturn(target)
      return
    }
    if (aboveOnClose.some(contains)) {
      deferReturn(target)
      return
    }
    const deferred = takeDeferredReturns()
    try {
      if (target?.isConnected) {
        target.focus({ preventScroll: true })
        if (document.activeElement === target) return
      }
      const next = top()
      for (const [index, candidate] of deferred.entries()) {
        if (!candidate.isConnected || (next && !next.wrapper.value?.contains(candidate))) continue
        candidate.focus({ preventScroll: true })
        if (document.activeElement === candidate) {
          deferred.splice(index, 1)
          return
        }
      }
      const dialog = next?.dialog.value
      if (dialog) {
        dialog.focus({ preventScroll: true })
        if (document.activeElement === dialog) return
      }
    } finally {
      if (top()) {
        for (const candidate of deferred.reverse()) deferReturn(candidate)
      }
      clearDeferredReturns()
    }
  }

  function focusInitially(event: Event) {
    if (!enabledForOpen || typeof document === 'undefined') return
    const dialog = dialogRef.value
    if (!dialog) return
    const active = document.activeElement
    if (
      !opener &&
      active !== document.body &&
      !dialog.contains(active) &&
      (active instanceof HTMLElement || active instanceof SVGElement)
    ) {
      opener = active
    }
    let target: HTMLElement | SVGElement | null | undefined
    const requestedFocus = initialFocus()
    try {
      target =
        typeof requestedFocus === 'string'
          ? dialog.querySelector<HTMLElement | SVGElement>(requestedFocus)
          : requestedFocus
    } catch {
      // An invalid selector falls back to the default initial focus.
    }
    if (target && dialog.contains(target)) {
      target.focus({ preventScroll: true })
      if (document.activeElement === target) {
        event.preventDefault()
        return
      }
    }
    const [rekaFirst] = tabbableCandidates(dialog)
    const [first] = tabbableCandidates(dialog, true)
    if (first && first !== rekaFirst) {
      event.preventDefault()
      first.focus({ preventScroll: true })
    }
  }

  let tabRecovery: ReturnType<typeof setTimeout> | undefined
  onBeforeUnmount(() => {
    unmounting = true
    if (typeof document !== 'undefined') {
      if (contains(entry)) {
        aboveOnClose = entriesAbove(entry)
        generationOnClose = pushCount()
      }
      remove(entry)
    }
    clearTimeout(tabRecovery)
  })
  function handleTab(event: KeyboardEvent) {
    if (!enabledForOpen || typeof document === 'undefined') return
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return
    const dialog = dialogRef.value
    if (!dialog) return
    // Reka DismissableLayer marks each layer; nested overlays own their Tab handling.
    if (event.target instanceof Element && event.target.closest('[data-dismissable-layer]') !== dialog) {
      clearTimeout(tabRecovery)
      tabRecovery = setTimeout(() => {
        if (!open.value || !dialog.isConnected || dialog.contains(document.activeElement)) return
        const candidates = tabbableCandidates(dialog, true)
        ;(event.shiftKey ? candidates[candidates.length - 1] : candidates[0])?.focus({ preventScroll: true })
      }, 0)
      return
    }
    const rekaCandidates = tabbableCandidates(dialog)
    const candidates = tabbableCandidates(dialog, true)
    const rekaFirst = rekaCandidates[0]
    const rekaLast = rekaCandidates[rekaCandidates.length - 1]
    const first = candidates[0]
    const last = candidates[candidates.length - 1]
    const active = document.activeElement
    const index = candidates.findIndex((node) => node === active)
    if (active === dialog && first && last) {
      event.preventDefault()
      ;(event.shiftKey ? last : first).focus({ preventScroll: true })
      return
    }
    if (first === rekaFirst && last === rekaLast) return
    const edge = event.shiftKey ? first : last
    const opposite = event.shiftKey ? last : first
    if (active === edge && opposite) {
      event.preventDefault()
      opposite.focus({ preventScroll: true })
    } else if (active === (event.shiftKey ? rekaFirst : rekaLast)) {
      const next = candidates[index + (event.shiftKey ? -1 : 1)]
      if (next) {
        event.preventDefault()
        next.focus({ preventScroll: true })
      }
    }
  }

  return { entry, depth, returnFocus, focusInitially, handleTab, isUnmounting: () => unmounting }
}
