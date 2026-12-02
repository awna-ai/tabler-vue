<script setup lang="ts">
import { computed } from 'vue'
import { useFieldControl, type TInputType } from '../form/field.js'
import type { TablerSize } from '../tokens/sizes.js'
import { controlSizes } from '../tokens/form.js'

const props = withDefaults(
  defineProps<{
    type?: TInputType | undefined
    size?: TablerSize | undefined
    plaintext?: boolean | undefined
    readonly?: boolean | undefined
    disabled?: boolean | undefined
    invalid?: boolean | undefined
    valid?: boolean | undefined
  }>(),
  {
    type: 'text',
    size: 'md',
    plaintext: false,
    readonly: false,
    disabled: false,
    invalid: false,
    valid: false,
  },
)
const model = defineModel<string | undefined>()
const control = useFieldControl(props)
// The value is written by hand, not with `v-model`: Vue's text model casts a `number` input's value to a number, and
// `v-model` here is always a string. As Vue's model does, nothing is written while an IME composition runs; its
// end writes the composed text.
function write(event: Event): void {
  model.value = (event.target as HTMLInputElement).value
}
function onInput(event: Event): void {
  if (!(event as InputEvent).isComposing) write(event)
}
const inputClass = computed(() => [
  props.plaintext ? 'form-control-plaintext' : 'form-control',
  // A size outside the map reads `undefined` or a prototype member, and Vue's class binding drops either.
  controlSizes[props.size],
  control.invalid.value ? 'is-invalid' : '',
  control.valid.value ? 'is-valid' : '',
])
</script>

<template>
  <input
    :id="control.id.value"
    :value="model ?? ''"
    :type="type"
    :class="inputClass"
    :readonly="plaintext || readonly"
    :disabled="disabled"
    :required="control.required.value"
    :aria-invalid="control.invalid.value ? 'true' : undefined"
    :aria-describedby="control.describedBy.value"
    @input="onInput"
    @compositionend="write"
  />
</template>
