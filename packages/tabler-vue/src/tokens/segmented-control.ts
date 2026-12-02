/** One choice: its button shows `label`, and `value` (unique among the options) is what `v-model` holds. */
export interface TSegmentedOption {
  value: string
  label: string
  disabled?: boolean | undefined
}

export const segmentedSizes = {
  sm: 'nav-sm',
  md: '',
  lg: 'nav-lg',
} as const
