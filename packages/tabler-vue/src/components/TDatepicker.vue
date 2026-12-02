<script setup lang="ts">
import { autoUpdate, computePosition, flip, shift } from '@floating-ui/vue'
import { computed, onBeforeUnmount, onMounted, ref, useAttrs, useTemplateRef, watch } from 'vue'
import { useFieldControl } from '../form/field.js'
import { useDocumentListener } from '../layer/document-listener.js'
import { useOverlayLayer } from '../layer/layer.js'
import {
  datepickerModes,
  datepickerPlacements,
  type TDatepickerMode,
  type TDatepickerPlacement,
} from '../tokens/datepicker.js'
import { controlSizes } from '../tokens/form.js'
import type { TablerSize } from '../tokens/sizes.js'
import { loadDatepicker } from '../widgets/datepicker.js'
import { useTablerWidget } from '../widgets/use-tabler-widget.js'

const props = withDefaults(
  defineProps<{
    /** One date (`v-model` is a string or `null`), several, or a range of two (`v-model` is an array). */
    mode?: TDatepickerMode | undefined
    /**
     * How the field shows a date: a pattern of `YYYY`, `MM`, `M`, `DD` and `D` (`'DD.MM.YYYY'`), `'iso'`, or
     * `Intl.DateTimeFormat` options. Without it, the locale's own short date.
     */
    format?: string | Intl.DateTimeFormatOptions | undefined
    /** The first date that can be picked, as `YYYY-MM-DD`. */
    min?: string | undefined
    /** The last date that can be picked, as `YYYY-MM-DD`. */
    max?: string | undefined
    /** A BCP 47 language tag for the month and weekday names; `'default'` is the browser's. */
    locale?: string | undefined
    /** The first day of the week: 0 is Sunday, 1 is Monday. */
    firstWeekday?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined
    placement?: TDatepickerPlacement | undefined
    size?: TablerSize | undefined
    disabled?: boolean | undefined
    invalid?: boolean | undefined
    valid?: boolean | undefined
  }>(),
  {
    mode: 'single',
    format: undefined,
    min: undefined,
    max: undefined,
    locale: 'default',
    firstWeekday: 1,
    placement: 'left',
    size: 'md',
    disabled: false,
    invalid: false,
    valid: false,
  },
)
defineOptions({ inheritAttrs: false })
const model = defineModel<string | string[] | null | undefined>()
const emit = defineEmits<{ 'load-error': [reason: unknown] }>()

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
function isoDates(value: unknown): string[] {
  const list: unknown[] = typeof value === 'string' ? [value] : Array.isArray(value) ? value : []
  return list.filter((date): date is string => typeof date === 'string' && ISO_DATE.test(date))
}
function sameDates(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((date, index) => date === b[index])
}

const control = useFieldControl(props)
// Bootstrap reads `data-bs-*` and `data-tblr-*` attributes on the element as widget options, and Tabler's own Data API
// starts a widget on `data-bs-toggle="datepicker"`, so those never reach the field.
const attrs = useAttrs()
// A function, not a computed: the attrs proxy is tracked only on a read, so a computed over attrs that start empty would
// never see attrs added later. Vue's `^` prefix (an attribute forced with `.attr`) is matched too.
function fieldAttrs(): Record<string, unknown> {
  return Object.fromEntries(Object.entries(attrs).filter(([name]) => !/^\^?data-(bs|tblr)-/i.test(name)))
}
const input = useTemplateRef<HTMLInputElement>('input')
const inputClass = computed(() => [
  'form-control',
  Object.hasOwn(controlSizes, props.size) ? controlSizes[props.size] : undefined,
  control.invalid.value ? 'is-invalid' : undefined,
  control.valid.value ? 'is-valid' : undefined,
])

// The dates the widget holds. Kept out of the config: a picked date must not count as a config change, which would
// recreate the widget under the user. Each new instance is given them instead.
let selected = isoDates(model.value)
// Every option Tabler reads is set here, a second guard behind the attribute filter: Bootstrap's base class merges
// `data-bs-*` attributes into the config, and the component's own config, merged last, then sets every key,
// `vcpOptions` included, whose `layouts` and `popups` the calendar writes as HTML.
const { instance, error } = useTablerWidget(loadDatepicker, input, () => ({
  boundInput: null,
  datepickerTheme: null,
  displayElement: null,
  displayMonthsCount: 1,
  inline: false,
  positionElement: null,
  weekNumbers: false,
  vcpOptions: {},
  selectionMode: Object.hasOwn(datepickerModes, props.mode) ? datepickerModes[props.mode] : 'single',
  dateFormat: props.format ?? null,
  dateMin: props.min ?? null,
  dateMax: props.max ?? null,
  locale: props.locale,
  firstWeekday: props.firstWeekday,
  placement: props.placement,
  selectedDates: [],
}))
watch(error, (reason) => {
  if (reason !== undefined) emit('load-error', reason)
})
watch(model, (value) => {
  const next = isoDates(value)
  if (sameDates(next, selected)) return
  selected = next
  instance.value?.setSelectedDates(next)
})

function onChange(event: Event): void {
  const dates = 'dates' in event ? isoDates(event.dates) : []
  selected = dates
  model.value = props.mode === 'single' ? (dates[0] ?? null) : dates
}

// The calendar puts its popup on <body>. Inside a modal, an offcanvas or a popover that is behind the overlay and
// outside its focus and pointer layers, so the popup moves into the overlay's layer and is placed there.
const layer = useOverlayLayer()
const shown = ref(false)
let stopPlacing = (): void => {}
function popup(): HTMLElement | null {
  const element = instance.value?.calendar?.context.mainElement
  return element instanceof HTMLElement ? element : null
}
function place(reference: HTMLElement, element: HTMLElement): void {
  void computePosition(reference, element, {
    placement: Object.hasOwn(datepickerPlacements, props.placement)
      ? datepickerPlacements[props.placement]
      : 'bottom-start',
    strategy: 'absolute',
    middleware: [flip(), shift({ padding: 8 })],
  }).then(({ x, y }) => {
    // Resolved after the calendar's own placement, which runs in the same event, so this one wins.
    if (!element.isConnected) return
    element.style.left = `${String(x)}px`
    element.style.top = `${String(y)}px`
  })
}
const inLayer = ref(false)
function stop(): void {
  shown.value = false
  inLayer.value = false
  stopPlacing()
  stopPlacing = () => {}
}
function onShown(): void {
  shown.value = true
  const element = popup()
  const target = layer.value
  const field = input.value
  if (!element || !field) return
  // Only a layer the field is inside: a layer's content can also be its trigger, whose field outlives it.
  if (target === 'body' || !target.contains(field)) {
    // A popup removed with a layer it once sat in goes back to the body, where the calendar keeps it.
    if (!element.isConnected) document.body.append(element)
    return
  }
  if (element.parentElement !== target) target.append(element)
  inLayer.value = true
  const reference = field.closest<HTMLElement>('.input-icon, .input-group') ?? field
  stopPlacing()
  stopPlacing = autoUpdate(reference, element, () => {
    place(reference, element)
  })
}
// A recreated or removed widget took its popup with it; a new one starts from the current dates.
watch(instance, (next) => {
  stop()
  if (next && selected.length > 0) next.setSelectedDates(selected)
})
watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) void instance.value?.hide()
  },
)
// Escape closes the popup and nothing under it, such as the modal it sits in. The calendar closes it on
// its own document listener; this one runs first, in the capture phase, and marks the key as handled, which the
// overlays under it check.
useDocumentListener(
  () => shown.value && inLayer.value,
  'keydown',
  (event) => {
    if (event.key === 'Escape') event.preventDefault()
  },
  true,
)

// Tabler fires namespaced events, which a template listener cannot name.
onMounted(() => {
  input.value?.addEventListener('change.bs.datepicker', onChange)
  input.value?.addEventListener('shown.bs.datepicker', onShown)
  input.value?.addEventListener('hidden.bs.datepicker', stop)
})
onBeforeUnmount(() => {
  input.value?.removeEventListener('change.bs.datepicker', onChange)
  input.value?.removeEventListener('shown.bs.datepicker', onShown)
  input.value?.removeEventListener('hidden.bs.datepicker', stop)
  stop()
})
</script>

<template>
  <input
    :id="control.id.value"
    ref="input"
    type="text"
    :class="inputClass"
    :disabled="disabled"
    :required="control.required.value"
    :aria-invalid="control.invalid.value ? 'true' : undefined"
    :aria-describedby="control.describedBy.value"
    autocomplete="off"
    v-bind="fieldAttrs()"
  />
</template>
