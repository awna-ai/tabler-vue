import { computed, inject, provide, type ComputedRef, type InjectionKey, type Ref } from 'vue'

// Nested overlays belong to the nearest modal so Tabler's z-index scale keeps them above it.
const overlayLayer: InjectionKey<Readonly<Ref<HTMLElement | null>>> = Symbol('overlayLayer')

export function provideOverlayLayer(element: Readonly<Ref<HTMLElement | null>>): void {
  provide(overlayLayer, element)
}

export function useOverlayLayer(): ComputedRef<HTMLElement | 'body'> {
  const element = inject(overlayLayer, undefined)
  return computed(() => element?.value ?? 'body')
}
