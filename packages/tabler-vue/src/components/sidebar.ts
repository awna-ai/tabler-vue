import type { TNavItem } from './navbar.js'

/** A heading between a sidebar's items, as Tabler's `li.nav-section-title`. `key` is unique among the entries. */
export interface TSidebarHeading {
  key: string
  heading: string
}

/** One entry of a sidebar's `items`: a nav item or a section heading. */
export type TSidebarEntry = TNavItem | TSidebarHeading

export function sidebarEntryIsHeading(entry: TSidebarEntry): entry is TSidebarHeading {
  return 'heading' in entry && typeof entry.heading === 'string'
}
