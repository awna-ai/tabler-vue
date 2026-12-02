<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { useTablerVue } from '../config/inject.js'
import { useFieldControl } from '../form/field.js'
import { useSplitAttrs } from '../form/choice.js'
import type { TablerSize } from '../tokens/sizes.js'
import { controlSizes } from '../tokens/form.js'
import { withoutTablerData } from '../widgets/attrs.js'
import {
  loadStrength,
  strengthRules,
  type StrengthConfig,
  type TPasswordStrengthLevel,
} from '../widgets/strength.js'
import { useTablerWidget } from '../widgets/use-tabler-widget.js'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    /** The length a password needs before its length scores; a numeric string counts as its number. */
    minLength?: number | string | undefined
    size?: TablerSize | undefined
    readonly?: boolean | undefined
    disabled?: boolean | undefined
    invalid?: boolean | undefined
    valid?: boolean | undefined
  }>(),
  { minLength: 8, size: 'md', readonly: false, disabled: false, invalid: false, valid: false },
)
const model = defineModel<string | undefined>()
const emit = defineEmits<{
  strength: [level: TPasswordStrengthLevel | null]
  'load-error': [reason: unknown]
}>()

const { locale } = useTablerVue()
const control = useFieldControl(props)
const split = useSplitAttrs()
const input = useTemplateRef<HTMLInputElement>('input')
const meter = useTemplateRef<HTMLDivElement>('meter')

// A template's `min-length="10"` passes a string, which Tabler's type check refuses: it counts as its number, and
// anything that is not a finite number is 8.
const minLength = computed(() => {
  // `Number` reads a blank string as 0, so a blank one is not a number here.
  const value =
    typeof props.minLength === 'string' && props.minLength.trim() === '' ? NaN : Number(props.minLength)
  return Number.isFinite(value) ? value : 8
})
// `input: null` keeps the meter on the password field beside it; every other option is given too.
const config = computed<StrengthConfig>(() => ({
  input: null,
  minLength: minLength.value,
  weights: { ...strengthRules.weights },
  thresholds: [...strengthRules.thresholds],
  scorer: null,
  messages: {
    weak: locale.value.strengthWeak,
    fair: locale.value.strengthFair,
    good: locale.value.strengthGood,
    strong: locale.value.strengthStrong,
  },
}))

// The password is written into the field on the client only, never bound as an attribute, so it never lands in
// server-rendered HTML. Registered before the widget's own hook, so the widget rates the model's value as it starts.
onMounted(() => {
  if (input.value) input.value.value = model.value ?? ''
})
const { instance, error } = useTablerWidget(loadStrength, meter, config)
watch(error, (reason) => {
  if (reason !== undefined) emit('load-error', reason)
})

// As Vue's own model does, nothing is written while an IME composition runs; its end writes the composed text.
function write(): void {
  model.value = input.value?.value ?? ''
}
function onInput(event: Event): void {
  if (!(event as InputEvent).isComposing) write()
}
// Tabler rates the field on its `input` event; a password set by the parent fires none, so it is rated here.
watch(
  model,
  (value) => {
    const element = input.value
    if (!element || element.value === (value ?? '')) return
    element.value = value ?? ''
    instance.value?.evaluate()
  },
  { flush: 'post' },
)

// Tabler's event carries the level and the score, never the password. A new instance (new options) starts from no
// level and announces the level again, so only a level that differs from the last one emitted is passed on.
let emitted: TPasswordStrengthLevel | null = null
function onChange(event: Event): void {
  const level = (event as Event & { strength: TPasswordStrengthLevel | null }).strength
  if (level === emitted) return
  emitted = level
  emit('strength', level)
}
onMounted(() => {
  meter.value?.addEventListener('change.bs.strength', onChange)
})
onBeforeUnmount(() => {
  meter.value?.removeEventListener('change.bs.strength', onChange)
})

// A passed-through `data-bs-*` attribute would start a second widget on the input (see `withoutTablerData`).
const inputAttrs = computed(() => withoutTablerData(split.input.value))
const inputClass = computed(() => [
  'form-control',
  // A size outside the map reads `undefined` or a prototype member, and Vue's class binding drops either.
  controlSizes[props.size],
  control.invalid.value ? 'is-invalid' : '',
  control.valid.value ? 'is-valid' : '',
])
</script>

<template>
  <div v-bind="split.root.value">
    <input
      :id="control.id.value"
      ref="input"
      :class="inputClass"
      autocomplete="new-password"
      :readonly="readonly"
      :disabled="disabled"
      :required="control.required.value"
      :aria-invalid="control.invalid.value ? 'true' : undefined"
      :aria-describedby="control.describedBy.value"
      v-bind="inputAttrs"
      type="password"
      @input="onInput"
      @compositionend="write"
    />
    <div
      ref="meter"
      class="strength"
      role="progressbar"
      :aria-label="locale.passwordStrength"
      aria-valuemin="0"
      aria-valuemax="4"
      aria-valuenow="0"
    >
      <div class="strength-segment" aria-hidden="true"></div>
      <div class="strength-segment" aria-hidden="true"></div>
      <div class="strength-segment" aria-hidden="true"></div>
      <div class="strength-segment" aria-hidden="true"></div>
    </div>
    <div class="strength-text" aria-live="polite"></div>
  </div>
</template>
