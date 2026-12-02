// Load Tabler's own Sparkline source, bundled at our build, never its whole bundle.
import type { TablerWidget, TablerWidgetClass } from './use-tabler-widget.js'

export type SparklineType = 'line' | 'bar' | 'circle' | 'tristate'
export type SparklineSpot = 'min' | 'max' | 'last'

// A type alias, not an interface, so it is assignable to Bootstrap's config record. The values are not in it: the
// component writes them to the element before each create, and hands new ones to `update`, so a new list of values
// redraws the live chart instead of recreating it.
export type SparklineConfig = {
  type: SparklineType
  width: number
  height: number
  min: number | null
  max: number | null
  fill: 'none' | 'auto'
  spot: SparklineSpot | 'none'
  pad: number
  barGap: number
  barRadius: number
  label: string | number | boolean | null
  threshold: number | null
  animation: number
}

// Declared here so the built declarations never name Tabler's source module (ADR-002).
export interface SparklineInstance extends TablerWidget {
  update(values: number[]): void
  render(): void
}

export async function loadSparkline(): Promise<TablerWidgetClass<SparklineInstance, SparklineConfig>> {
  const { default: Sparkline } = await import('@tabler/core/js/src/sparkline')
  return Sparkline
}
