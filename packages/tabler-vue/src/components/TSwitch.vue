<script setup lang="ts">
import { computed } from 'vue'
import { useFieldControl } from '../form/field.js'
import { choiceInputClass, resyncChecked, useSplitAttrs } from '../form/choice.js'

defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{
    label?: string | undefined
    description?: string | undefined
    inline?: boolean | undefined
    name?: string | undefined
    disabled?: boolean | undefined
    invalid?: boolean | undefined
    valid?: boolean | undefined
  }>(),
  {
    label: undefined,
    description: undefined,
    inline: false,
    name: undefined,
    disabled: false,
    invalid: false,
    valid: false,
  },
)
const model = defineModel<boolean | undefined>()
defineSlots<{ default?: () => unknown }>()
const control = useFieldControl(props)
// `class` and `style` go on the label, every other attribute on the input, after the field's: an own `id` wins.
const attrs = useSplitAttrs()
function onChange(event: Event): void {
  const toggle = event.target as HTMLInputElement
  model.value = toggle.checked
  resyncChecked(
    () => [toggle],
    () => model.value === true,
  )
}
const inputClass = computed(() => choiceInputClass(control.invalid.value, control.valid.value))
</script>

<template>
  <label
    :class="inline ? 'form-check form-switch form-check-inline' : 'form-check form-switch'"
    v-bind="attrs.root.value"
  >
    <input
      :id="control.id.value"
      type="checkbox"
      role="switch"
      :class="inputClass"
      :checked="model === true"
      :name="name"
      :disabled="disabled"
      :required="control.required.value"
      :aria-invalid="control.invalid.value ? 'true' : undefined"
      :aria-describedby="control.describedBy.value"
      v-bind="attrs.input.value"
      @change="onChange"
    />
    <span
      v-if="label || $slots.default"
      :class="control.required.value ? 'form-check-label required' : 'form-check-label'"
      ><slot>{{ label }}</slot></span
    >
    <span v-if="description" class="form-check-description">{{ description }}</span>
  </label>
</template>
