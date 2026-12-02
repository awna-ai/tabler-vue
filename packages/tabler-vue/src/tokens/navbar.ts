export type NavbarExpand = 'sm' | 'md' | 'lg' | 'xl' | 'xxl' | 'always' | 'never'

// The breakpoint at and above which the menu shows in the bar; under it the toggler shows it. `never` keeps the
// toggler at every width, and `always` never shows one.
export const navbarExpands = {
  sm: 'navbar-expand-sm',
  md: 'navbar-expand-md',
  lg: 'navbar-expand-lg',
  xl: 'navbar-expand-xl',
  xxl: 'navbar-expand-xxl',
  always: 'navbar-expand',
  never: '',
} as const satisfies Record<NavbarExpand, string>

// Moves the end slot after the menu from the same breakpoint, as Tabler's demo header does.
export const navbarEndOrders = {
  sm: 'order-sm-last',
  md: 'order-md-last',
  lg: 'order-lg-last',
  xl: 'order-xl-last',
  xxl: 'order-xxl-last',
  always: 'order-last',
  never: '',
} as const satisfies Record<NavbarExpand, string>

export type NavbarFlag = 'sticky' | 'transparent' | 'overlap'
export const navbarFlags = {
  sticky: 'sticky-top',
  transparent: 'navbar-transparent',
  overlap: 'navbar-overlap',
} as const satisfies Record<NavbarFlag, string>

export const navbarTags = ['header', 'div'] as const
export type NavbarTag = (typeof navbarTags)[number]
