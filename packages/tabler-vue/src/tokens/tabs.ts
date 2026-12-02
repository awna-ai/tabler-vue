/** One tab: its trigger shows `label`, and `value` (unique among the tabs) is what `v-model` holds. */
export interface TTabsItem {
  value: string
  label: string
  disabled?: boolean | undefined
}

export const tabsVariants = {
  tabs: 'nav-tabs',
  pills: 'nav-pills',
} as const
export type TabsVariant = keyof typeof tabsVariants

// Inside a card header, Bootstrap pulls each style into the header's edges with its own class.
export const tabsCardHeaderVariants = {
  tabs: 'card-header-tabs',
  pills: 'card-header-pills',
} as const
