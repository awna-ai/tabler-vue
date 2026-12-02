import { onBeforeUnmount, watch } from 'vue'

// Listens on the document only while `active` holds, so a closed overlay keeps no listener.
export function useDocumentListener<K extends keyof DocumentEventMap>(
  active: () => boolean,
  type: K,
  listener: (event: DocumentEventMap[K]) => void,
  capture = false,
): void {
  let remove = () => {}
  watch(
    active,
    (on) => {
      remove()
      remove = () => {}
      if (!on) return
      document.addEventListener(type, listener, capture)
      remove = () => {
        document.removeEventListener(type, listener, capture)
      }
    },
    { immediate: true },
  )
  onBeforeUnmount(() => {
    remove()
  })
}
