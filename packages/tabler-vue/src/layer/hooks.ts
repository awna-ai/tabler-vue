import { onBeforeUnmount } from 'vue'
import { afterTransition } from './transition.js'

function reflow(element: Element): number {
  return (element as HTMLElement).offsetHeight
}

export function useOverlayTransition(options: { hiding?: boolean } = {}) {
  let pendingDone: (() => void) | undefined
  const followers = new Set<() => void>()
  let cancelTimer = () => {}
  let cancelWait = () => {}

  function finish() {
    cancelWait()
    cancelTimer()
    cancelWait = () => {}
    cancelTimer = () => {}
    const done = pendingDone
    pendingDone = undefined
    done?.()
    const next = [...followers]
    followers.clear()
    for (const follower of next) follower()
  }

  function whenFinished(next: () => void): () => void {
    if (!pendingDone) {
      next()
      return () => {}
    }
    followers.add(next)
    return () => {
      followers.delete(next)
    }
  }

  function wait(element: Element, done: () => void, change: () => void) {
    finish()
    pendingDone = done
    change()
    cancelTimer = afterTransition([element, ...element.querySelectorAll('.modal-dialog')], finish)
  }

  function enter(element: Element, done: () => void) {
    followers.clear()
    wait(element, done, () => {
      ;(element as HTMLElement).inert = false
      void reflow(element)
      if (options.hiding) element.classList.remove('hiding')
      element.classList.add('show')
    })
  }

  function leave(element: Element, done: () => void) {
    wait(element, done, () => {
      if (options.hiding) element.classList.add('hiding')
      else element.classList.remove('show')
      ;(element as HTMLElement).inert = true
    })
  }

  function leaveAfter(element: Element, done: () => void, previous: ReturnType<typeof useOverlayTransition>) {
    finish()
    pendingDone = done
    cancelWait = previous.whenFinished(() => {
      pendingDone = undefined
      leave(element, done)
    })
  }

  onBeforeUnmount(finish)
  return { enter, leave, leaveAfter, whenFinished, cancelled: finish }
}
