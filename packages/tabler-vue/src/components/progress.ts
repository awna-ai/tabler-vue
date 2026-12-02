import type { TablerColor } from '../tokens/colors.js'

export interface ProgressSegment {
  value: number
  color?: TablerColor
  label?: string
  striped?: boolean
  animated?: boolean
}
