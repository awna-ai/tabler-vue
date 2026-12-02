<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { countUpPlaceholder, countUpPlainText, loadCountUp, type CountUpConfig } from '../widgets/count-up.js'
import { useTablerWidget } from '../widgets/use-tabler-widget.js'

const props = withDefaults(
  defineProps<{
    /** The number counted to; in minutes with `format="time"`. */
    value: number
    /** The number counting starts from. */
    start?: number | undefined
    /** How long the count takes, in seconds; 0 shows the number at once. */
    duration?: number | undefined
    decimals?: number | undefined
    /** Groups thousands with `separator`. */
    grouping?: boolean | undefined
    separator?: string | undefined
    /** The decimal mark. */
    decimal?: string | undefined
    prefix?: string | undefined
    suffix?: string | undefined
    /** `time` shows a value in minutes as `h:mm`. */
    format?: 'number' | 'time' | undefined
    /** Writes the number its own way, in place of the options above. */
    formatter?: ((value: number) => string) | undefined
    /** Slows the count down towards its end. */
    easing?: boolean | undefined
    /** Waits until the number scrolls into view before counting. */
    inView?: boolean | undefined
  }>(),
  {
    start: 0,
    duration: 2,
    decimals: 0,
    grouping: true,
    separator: ',',
    decimal: '.',
    prefix: '',
    suffix: '',
    format: 'number',
    formatter: undefined,
    easing: true,
    inView: true,
  },
)
const emit = defineEmits<{
  start: []
  complete: []
  'load-error': [reason: unknown]
}>()

// The server and the first render show the plain number, as Tabler's own markup does. The text is fixed at setup on
// purpose: once the widget runs, it owns the element's text, and a render that wrote a new text would overwrite it.
const initialText = countUpPlainText(props.value, props)

const counter = useTemplateRef<HTMLSpanElement>('counter')
// The value the live instance counts to, so a value it already has is not handed to it again.
let given: number | undefined

const { instance, error } = useTablerWidget(
  loadCountUp,
  counter,
  (): CountUpConfig => ({
    autoAnimate: true,
    startVal: props.start,
    duration: props.duration,
    decimalPlaces: props.decimals,
    useEasing: props.easing,
    useGrouping: props.grouping,
    separator: props.separator,
    decimal: props.decimal,
    prefix: props.prefix,
    suffix: props.suffix,
    format: props.format,
    formatter: props.formatter ?? null,
    inView: props.inView,
    blank: !Number.isFinite(props.value),
  }),
  {
    // Tabler reads the number it counts to from the element's text, and can read it wrong, so each create starts it
    // on a placeholder and the instance watcher below sets the target. A blank one gets no number: Tabler then counts
    // nothing and shows nothing.
    beforeCreate(element, config) {
      element.textContent = config.blank ? '' : countUpPlaceholder(config)
    },
  },
)

// Without a live widget (still loading, or failed), the element shows the plain number.
function showPlain(): void {
  if (counter.value) counter.value.textContent = countUpPlainText(props.value, props)
}
watch(error, (reason) => {
  if (reason === undefined) return
  showPlain()
  emit('load-error', reason)
})
watch(instance, (next) => {
  if (!next || !Number.isFinite(props.value)) return
  given = props.value
  next.retarget(props.value)
  if (!props.inView) next.start()
})
// A new value counts on in the live widget. Post-flush, after a recreate in the same tick has already given the new
// instance its value, so that one is not handed it twice.
watch(
  () => props.value,
  (value) => {
    if (!instance.value) {
      showPlain()
      return
    }
    if (Object.is(value, given) || !Number.isFinite(value)) return
    given = value
    instance.value.retarget(value)
  },
  { flush: 'post' },
)

function onStart(): void {
  emit('start')
}
function onComplete(): void {
  emit('complete')
}
// Tabler fires namespaced events, which a template listener cannot name.
onMounted(() => {
  counter.value?.addEventListener('start.bs.countup', onStart)
  counter.value?.addEventListener('complete.bs.countup', onComplete)
})
onBeforeUnmount(() => {
  counter.value?.removeEventListener('start.bs.countup', onStart)
  counter.value?.removeEventListener('complete.bs.countup', onComplete)
})
</script>

<template>
  <span ref="counter">{{ initialText }}</span>
</template>
