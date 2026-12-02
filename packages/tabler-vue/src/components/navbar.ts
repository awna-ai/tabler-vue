import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { TablerColor } from '../tokens/colors.js'

/**
 * One nav entry. `key` is unique among its siblings. An item with `children` opens a menu of links and takes no
 * `href`; only one level of children is rendered, so a child's own `children` are ignored. A child in a menu renders
 * its label only: its `badge` and the `icon` slot show on items in the bar.
 */
export interface TNavItem {
  key: string
  label: string
  href?: string | undefined
  active?: boolean | undefined
  disabled?: boolean | undefined
  badge?: { label: string; color?: TablerColor | undefined } | undefined
  children?: readonly TNavItem[] | undefined
}

/** A parent counts as the current section when it is marked active itself or one of its children is. */
export function navItemActive(item: TNavItem): boolean {
  return item.active === true || (item.children?.some((child) => child.active === true) ?? false)
}

/** What the navbar puts on an item's link, given to the `item` slot so a router link can carry it too. */
export type NavLinkAttrs =
  { 'aria-disabled': true; tabindex: -1 } | { href: string | undefined; 'aria-current': 'page' | undefined }

/** The link's classes, as the bar (`nav-link`) or a menu (`dropdown-item`) styles it. */
export function navLinkClass(item: TNavItem, menu: boolean): string {
  return [
    menu ? 'dropdown-item' : 'nav-link',
    menu && item.active === true ? 'active' : '',
    item.disabled === true ? 'disabled' : '',
  ]
    .filter(Boolean)
    .join(' ')
}

/** The badge takes a colour only when the item names one, so an item without one keeps Tabler's plain badge. */
export function navBadgeColor(item: TNavItem): { color?: TablerColor } {
  const color = item.badge?.color
  return color === undefined ? {} : { color }
}

export function navItemHasChildren(item: TNavItem): boolean {
  return (item.children?.length ?? 0) > 0
}

export function navLinkAttrs(item: TNavItem): NavLinkAttrs {
  if (item.disabled === true) return { 'aria-disabled': true, tabindex: -1 }
  return { href: item.href, 'aria-current': item.active === true ? ('page' as const) : undefined }
}

/**
 * The collapsed menu's state under a toggler. With no toggler (`expand: 'always'`) the menu always shows. Above its
 * breakpoint Tabler's CSS hides the toggler and always shows the menu, so a change of `open` there (an app closing the
 * menu on a route change) rests the panel at once instead of shrinking the visible menu to nothing.
 */
export function useNavCollapse(
  toggler: Ref<boolean>,
  open: Ref<boolean>,
  togglerEl: Ref<HTMLButtonElement | undefined>,
): { shown: ComputedRef<boolean>; instant: Ref<boolean> } {
  const instant = ref(false)
  const shown = computed(() => !toggler.value || open.value)
  // Watches what the panel follows, so a change of `expand` that opens or closes it counts as well as one of `open`.
  watch(
    shown,
    () => {
      const element = togglerEl.value
      instant.value = !element || getComputedStyle(element).display === 'none'
    },
    { flush: 'pre' },
  )
  return { shown, instant }
}
