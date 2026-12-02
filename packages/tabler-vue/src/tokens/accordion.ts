/** One accordion section: its header shows `title`, and `value` (unique among the items) is what `v-model` holds. */
export interface TAccordionItem {
  value: string
  title: string
  disabled?: boolean | undefined
}

export const accordionVariants = {
  flush: 'accordion-flush',
  tabs: 'accordion-tabs',
} as const
export type AccordionVariant = keyof typeof accordionVariants

export const accordionToggles = {
  chevron: 'accordion-button-toggle',
  plus: 'accordion-button-toggle accordion-button-toggle-plus',
} as const
export type AccordionToggle = keyof typeof accordionToggles
