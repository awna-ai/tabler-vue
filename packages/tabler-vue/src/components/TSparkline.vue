<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import type { TablerColor } from '../tokens/colors.js'
import type { TablerSize } from '../tokens/sizes.js'
import { sparklineSizes } from '../tokens/sparkline.js'
import { textColors } from '../tokens/text.js'
import {
  loadSparkline,
  type SparklineConfig,
  type SparklineSpot,
  type SparklineType,
} from '../widgets/sparkline.js'
import { useTablerWidget } from '../widgets/use-tabler-widget.js'

const props = withDefaults(
  defineProps<{
    /** What the chart shows; with the values, its accessible name. */
    label: string
    values: readonly number[]
    /** Replaces the values in the accessible name, for a long series. */
    valuesText?: string | undefined
    type?: SparklineType | undefined
    /** The chart's drawing width and height, in SVG units; the box takes its size from `size`. */
    width?: number | undefined
    height?: number | undefined
    min?: number | undefined
    max?: number | undefined
    /** Fills the area under a line. */
    fill?: boolean | undefined
    /** Marks one point of a line. */
    spot?: SparklineSpot | undefined
    pad?: number | undefined
    barGap?: number | undefined
    barRadius?: number | undefined
    /** A dashed guide at this value; bars below it take the negative colour. */
    threshold?: number | undefined
    /** A text over the chart; `'auto'` shows the last value, or a circle's share. */
    text?: string | number | undefined
    /** How long a redraw tweens, in milliseconds; 0 redraws at once. */
    animation?: number | undefined
    color?: TablerColor | undefined
    size?: TablerSize | undefined
    /** Equal width and height, for a circle. */
    square?: boolean | undefined
    disabled?: boolean | undefined
  }>(),
  {
    valuesText: undefined,
    type: 'line',
    width: 80,
    height: 24,
    min: undefined,
    max: undefined,
    fill: false,
    spot: undefined,
    pad: 2,
    barGap: 2,
    barRadius: 2,
    threshold: undefined,
    text: undefined,
    animation: 300,
    color: undefined,
    size: undefined,
    square: false,
    disabled: false,
  },
)
const emit = defineEmits<{ 'load-error': [reason: unknown] }>()

const chart = useTemplateRef<HTMLSpanElement>('chart')
const name = computed(() => {
  // Tabler draws only the finite values, so the name lists only those.
  const values = props.valuesText ?? props.values.filter((value) => Number.isFinite(value)).join(', ')
  return values === '' ? props.label : `${props.label}: ${values}`
})
const colorClass = computed(() =>
  props.color !== undefined && Object.hasOwn(textColors, props.color) ? textColors[props.color] : undefined,
)
const sizeClass = computed(() =>
  props.size !== undefined && Object.hasOwn(sparklineSizes, props.size)
    ? sparklineSizes[props.size] || undefined
    : undefined,
)

// The values Tabler reads from the element. Written before each create and handed to `update` after, so new values
// redraw (and tween) the live chart instead of recreating it.
function serialize(values: readonly number[]): string {
  return values.join(',')
}
let given: string | undefined

// Tabler reads an option from any `data-tblr…` or `data-bs…` attribute, `tblr` first and with or without a hyphen
// (`data-tblr-values`, `data-tblrvalues`), so every attribute it would read the values from goes before ours is set.
function clearValuesAttributes(element: HTMLElement): void {
  for (const key of Object.keys(element.dataset)) {
    const prefix = ['tblr', 'bs'].find((candidate) => key.startsWith(candidate))
    if (prefix === undefined) continue
    const rest = key.slice(prefix.length)
    if (rest.charAt(0).toLowerCase() + rest.slice(1) === 'values')
      Reflect.deleteProperty(element.dataset, key)
  }
}

const { instance, error } = useTablerWidget(
  loadSparkline,
  chart,
  (): SparklineConfig => ({
    type: props.type,
    width: props.width,
    height: props.height,
    min: props.min ?? null,
    max: props.max ?? null,
    fill: props.fill ? 'auto' : 'none',
    spot: props.spot ?? 'none',
    pad: props.pad,
    barGap: props.barGap,
    barRadius: props.barRadius,
    label: props.text ?? null,
    threshold: props.threshold ?? null,
    animation: props.animation,
  }),
  {
    beforeCreate(element) {
      given = serialize(props.values)
      clearValuesAttributes(element)
      element.setAttribute('data-bs-values', given)
    },
  },
)
watch(error, (reason) => {
  if (reason !== undefined) emit('load-error', reason)
})
watch(
  () => serialize(props.values),
  (values) => {
    if (values === given) return
    given = values
    instance.value?.update([...props.values])
  },
)
</script>

<template>
  <span
    ref="chart"
    class="sparkline"
    :class="[sizeClass, { 'sparkline-square': square }, colorClass, { 'sparkline-disabled': disabled }]"
    role="img"
    :aria-label="name"
  ></span>
</template>
