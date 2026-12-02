import type { TablerColor } from '../tokens/colors.js'

export interface RowActionItem {
  key: string
  label: string
  disabled?: boolean
  hint?: string
  tone?: TablerColor
}
