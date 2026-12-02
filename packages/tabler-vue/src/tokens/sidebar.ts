import type { NavbarExpand } from './navbar.js'

// The navbar's breakpoints but `never`: Tabler styles a vertical navbar only when it carries a `navbar-expand*` class,
// so a sidebar with none would show its groups as floating menus instead of in place.
export type SidebarExpand = Exclude<NavbarExpand, 'never'>
export const sidebarExpands = {
  sm: 'navbar-expand-sm',
  md: 'navbar-expand-md',
  lg: 'navbar-expand-lg',
  xl: 'navbar-expand-xl',
  xxl: 'navbar-expand-xxl',
  always: 'navbar-expand',
} as const satisfies Record<SidebarExpand, string>

export type SidebarFlag = 'end'

// `end` puts the sidebar on the inline end of the page.
export const sidebarFlags = {
  end: 'navbar-right',
} as const satisfies Record<SidebarFlag, string>

export const sidebarTags = ['aside', 'div'] as const
export type SidebarTag = (typeof sidebarTags)[number]
