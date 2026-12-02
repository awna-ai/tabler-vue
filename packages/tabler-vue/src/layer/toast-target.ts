// Toasts sit above every overlay and are not part of the page behind it, so using one keeps an overlay open.
export function fromToast(event: { detail: { originalEvent: Event } }): boolean {
  const target = event.detail.originalEvent.target
  return target instanceof Element && target.closest('.toast') !== null
}
