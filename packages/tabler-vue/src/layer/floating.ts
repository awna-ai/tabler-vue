// Places Tabler's tooltip and popover markup with floating-ui.
import { arrow, autoUpdate, flip, offset, shift, useFloating, type Side } from '@floating-ui/vue'
import { computed, watch, type ComputedRef, type CSSProperties, type MaybeRefOrGetter, type Ref } from 'vue'

export function useFloatingArrow(options: {
  reference: Readonly<Ref<HTMLElement | null>>
  floating: Readonly<Ref<HTMLElement | null>>
  arrow: Readonly<Ref<HTMLElement | null>>
  sides: Record<Side, string>
  placement: MaybeRefOrGetter<Side>
  offset: number
}): {
  floatingStyles: Readonly<Ref<CSSProperties>>
  arrowStyles: ComputedRef<CSSProperties>
} {
  const { floatingStyles, middlewareData, placement, update } = useFloating(
    options.reference,
    options.floating,
    {
      placement: options.placement,
      whileElementsMounted: autoUpdate,
      middleware: [
        offset(options.offset),
        flip({ fallbackPlacements: ['top', 'right', 'bottom', 'left'] }),
        shift({ padding: 8 }),
        arrow({ element: options.arrow }),
      ],
    },
  )
  const side = computed(() => placement.value.split('-')[0] as Side)
  const arrowStyles = computed<CSSProperties>(() => {
    const { x, y } = middlewareData.value.arrow ?? {}
    return {
      position: 'absolute',
      ...(typeof x === 'number' ? { left: `${x.toString()}px` } : {}),
      ...(typeof y === 'number' ? { top: `${y.toString()}px` } : {}),
    }
  })
  // Vue's class patch replaces className and would drop the show class the transition hooks add.
  watch(
    [options.floating, side],
    ([floating, side]) => {
      if (!floating) return
      floating.classList.remove(...Object.values(options.sides))
      floating.classList.add(options.sides[side])
      update()
    },
    { flush: 'post' },
  )
  return { floatingStyles, arrowStyles }
}
