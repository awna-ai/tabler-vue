<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { useFieldControl } from '../form/field.js'
import { useSplitAttrs } from '../form/choice.js'
import type { TablerSize } from '../tokens/sizes.js'
import { otpSizes } from '../tokens/form.js'
import { withoutTablerData } from '../widgets/attrs.js'
import { loadOtpInput, type OtpInputConfig, type TOtpInputType } from '../widgets/otp-input.js'
import { useTablerWidget } from '../widgets/use-tabler-widget.js'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    /** How many characters, 1 to 32. Default: the sum of `groups`, else 6. */
    length?: number | undefined
    /** Splits the cells into groups of these sizes, with `separator` between them. */
    groups?: readonly number[] | undefined
    separator?: string | undefined
    /** Shows a dot in each filled cell instead of its character. */
    mask?: boolean | undefined
    /** Which characters the code takes. */
    type?: TOtpInputType | undefined
    size?: TablerSize | undefined
    /** Draws the cells joined, with no gap between them. */
    connected?: boolean | undefined
    autocomplete?: string | undefined
    readonly?: boolean | undefined
    disabled?: boolean | undefined
    invalid?: boolean | undefined
    valid?: boolean | undefined
  }>(),
  {
    length: undefined,
    groups: undefined,
    separator: '·',
    mask: false,
    type: 'numeric',
    size: 'md',
    connected: false,
    autocomplete: 'one-time-code',
    readonly: false,
    disabled: false,
    invalid: false,
    valid: false,
  },
)
const model = defineModel<string | undefined>()
const emit = defineEmits<{
  complete: [value: string]
  'load-error': [reason: unknown]
}>()

// Tabler's input mode and pattern for each type, rendered here too, so the server's markup matches the widget's.
const types = {
  numeric: { inputmode: 'numeric', pattern: '[0-9]*' },
  alphanumeric: { inputmode: 'text', pattern: '[A-Za-z0-9]*' },
  alpha: { inputmode: 'text', pattern: '[A-Za-z]*' },
} as const

const control = useFieldControl(props)
const split = useSplitAttrs()
const root = useTemplateRef<HTMLDivElement>('root')
const input = useTemplateRef<HTMLInputElement>('input')

const typeName = computed<TOtpInputType>(() => (Object.hasOwn(types, props.type) ? props.type : 'numeric'))
// Tabler's own rule: the first whole, positive count wins, capped at 32, else 6.
function usable(count: number | undefined): number | undefined {
  return count !== undefined && Number.isInteger(count) && count > 0 ? Math.min(count, 32) : undefined
}
const groupList = computed(() => (props.groups && props.groups.length > 0 ? [...props.groups] : null))
const resolvedLength = computed(
  () => usable(props.length) ?? usable(groupList.value?.reduce((sum, group) => sum + group, 0)) ?? 6,
)

// Every option is given, so a `data-bs-*` attribute on the element never sets one.
const config = computed<OtpInputConfig>(() => ({
  length: resolvedLength.value,
  groups: groupList.value,
  separator: props.separator,
  mask: props.mask,
  type: typeName.value,
}))

// The model is written into the input on the client only, so a code given on the server never lands in its HTML.
// Registered before the widget's own hook, so the widget starts on the model's value.
onMounted(() => {
  if (input.value) input.value.value = model.value ?? ''
})
const { instance, error } = useTablerWidget(loadOtpInput, root, config)
watch(error, (reason) => {
  if (reason !== undefined) emit('load-error', reason)
})

// Tabler cleans the value as it starts (it drops what the type does not take, and cuts it to the length); the model
// follows.
function follow(): void {
  const value = input.value?.value
  if (value !== undefined && value !== (model.value ?? '')) model.value = value
}
// A new instance (first start, or new options) takes the model, so a model the parent changed in the same tick wins
// over what the old instance left in the input.
watch(instance, (next) => {
  if (!next || !input.value) return
  const value = model.value ?? ''
  if (input.value.value !== value) next.setValue(value)
  follow()
})
// A model set by the parent goes through Tabler, which cleans and draws it; the model then follows what it kept.
watch(
  model,
  (value) => {
    const element = input.value
    if (!element || element.value === (value ?? '')) return
    if (instance.value) instance.value.setValue(value ?? '')
    else element.value = value ?? ''
    follow()
  },
  { flush: 'post' },
)

// Tabler fires namespaced events, which a template listener cannot name.
function onInput(): void {
  follow()
}
function onComplete(): void {
  emit('complete', input.value?.value ?? '')
}
onMounted(() => {
  root.value?.addEventListener('input.bs.otpInput', onInput)
  root.value?.addEventListener('complete.bs.otpInput', onComplete)
})
onBeforeUnmount(() => {
  root.value?.removeEventListener('input.bs.otpInput', onInput)
  root.value?.removeEventListener('complete.bs.otpInput', onComplete)
})
// Without a running widget (before its chunk loads, or after it fails) the input is a plain field: the model follows
// its native input, uncleaned. As Vue's own model does, nothing is written while an IME composition runs.
function onNativeInput(event: Event): void {
  if (!instance.value && !(event as InputEvent).isComposing) follow()
}
function onCompositionEnd(): void {
  if (!instance.value) follow()
}
// A passed-through `data-bs-*` attribute would start a second widget on the input (see `withoutTablerData`).
const inputAttrs = computed(() => withoutTablerData(split.input.value))

const rootClass = computed(() => [
  'otp',
  // A size outside the map reads `undefined` or a prototype member, and Vue's class binding drops either.
  Object.hasOwn(otpSizes, props.size) ? otpSizes[props.size] : '',
  props.connected ? 'otp-connected' : '',
  control.invalid.value ? 'is-invalid' : '',
  control.valid.value ? 'is-valid' : '',
  // Tabler adds this class as it draws the cells; a re-render must keep it, or the real input shows over them.
  instance.value ? 'otp-rendered' : '',
])
</script>

<template>
  <div ref="root" :class="rootClass" v-bind="split.root.value">
    <input
      :id="control.id.value"
      ref="input"
      class="otp-input"
      :autocomplete="autocomplete"
      :readonly="readonly"
      :disabled="disabled"
      :required="control.required.value"
      :aria-invalid="control.invalid.value ? 'true' : undefined"
      :aria-describedby="control.describedBy.value"
      v-bind="inputAttrs"
      type="text"
      :maxlength="resolvedLength"
      :inputmode="types[typeName].inputmode"
      :pattern="types[typeName].pattern"
      @input="onNativeInput"
      @compositionend="onCompositionEnd"
    />
  </div>
</template>
