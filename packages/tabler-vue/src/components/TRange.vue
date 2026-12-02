<script setup lang="ts">
import { nextTick, onUpdated, useTemplateRef } from 'vue'
import { useFieldControl } from '../form/field.js'

const props = withDefaults(
  defineProps<{
    min?: number | undefined
    max?: number | undefined
    step?: number | 'any' | undefined
    disabled?: boolean | undefined
    invalid?: boolean | undefined
    valid?: boolean | undefined
  }>(),
  { min: undefined, max: undefined, step: undefined, disabled: false, invalid: false, valid: false },
)
const model = defineModel<number | undefined>()
// `required` is left off: it does not apply to a range, which always has a value. Tabler draws no invalid or valid
// state on a range, so the state sets only `aria-invalid`.
const control = useFieldControl(props)
const range = useTemplateRef<HTMLInputElement>('range')

// The range shows its model. Vue may set the value before new `min`, `max` or `step` (it patches props in template
// order unless attributes fall through), so the browser clamps it to the old bounds; and a parent that rejects a move
// renders nothing. So after each render, and after each write once the parent has had its say, the value is set
// again by hand. An empty model shows the browser's default, the middle of the range.
function sync(): void {
  const element = range.value
  if (!element) return
  // A range's value is never `''`, so an empty model is always set, which puts the range back at its default.
  const wanted = model.value === undefined ? '' : String(model.value)
  if (element.value !== wanted) element.value = wanted
}
onUpdated(sync)
function onInput(event: Event): void {
  model.value = Number((event.target as HTMLInputElement).value)
  void nextTick(sync)
}
</script>

<template>
  <input
    :id="control.id.value"
    ref="range"
    type="range"
    class="form-range"
    :value="model"
    :min="min"
    :max="max"
    :step="step"
    :disabled="disabled"
    :aria-invalid="control.invalid.value ? 'true' : undefined"
    :aria-describedby="control.describedBy.value"
    @input="onInput"
  />
</template>
