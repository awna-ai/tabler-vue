<script setup lang="ts">
import { computed, useAttrs, useId, useTemplateRef } from 'vue'
import { useFieldControl } from '../form/field.js'
import { choiceInputClass, resyncChecked, useSplitAttrs, type TChoiceOption } from '../form/choice.js'

defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{
    label?: string | undefined
    description?: string | undefined
    options?: readonly TChoiceOption[] | undefined
    inline?: boolean | undefined
    name?: string | undefined
    disabled?: boolean | undefined
    invalid?: boolean | undefined
    valid?: boolean | undefined
  }>(),
  {
    label: undefined,
    description: undefined,
    options: undefined,
    inline: false,
    name: undefined,
    disabled: false,
    invalid: false,
    valid: false,
  },
)
// One check writes a boolean; a group (`options`) writes the checked options' values, in the order they were checked.
const model = defineModel<boolean | readonly string[] | undefined>()
defineSlots<{ default?: () => unknown }>()
const control = useFieldControl(props)
// A single check splits its attributes as `TSwitch` does; a group puts them all on its `role="group"` root.
const attrs = useAttrs()
const split = useSplitAttrs()
const headingId = useId()
const group = useTemplateRef<HTMLElement>('group')

const inputClass = computed(() => choiceInputClass(control.invalid.value, control.valid.value))
const checkClass = computed(() => (props.inline ? 'form-check form-check-inline' : 'form-check'))
// A model that is not an array reads as nothing checked, so a group bound to a boolean starts a new array.
const isList = (value: unknown): value is readonly string[] => Array.isArray(value)
const selected = computed<readonly string[]>(() => (isList(model.value) ? model.value : []))

function onSingleChange(event: Event): void {
  const box = event.target as HTMLInputElement
  model.value = box.checked
  resyncChecked(
    () => [box],
    () => model.value === true,
  )
}
function onOptionChange(option: TChoiceOption, event: Event): void {
  const rest = selected.value.filter((value) => value !== option.value)
  model.value = (event.target as HTMLInputElement).checked ? [...rest, option.value] : rest
  resyncChecked(
    () => group.value?.querySelectorAll('input') ?? [],
    (box) => selected.value.includes(box.value),
  )
}
</script>

<template>
  <div
    v-if="options"
    ref="group"
    role="group"
    :aria-labelledby="label ? headingId : undefined"
    :aria-describedby="control.describedBy.value"
    v-bind="attrs"
  >
    <div v-if="label" :id="headingId" :class="control.required.value ? 'form-label required' : 'form-label'">
      {{ label }}
    </div>
    <label v-for="option in options" :key="option.value" :class="checkClass">
      <input
        type="checkbox"
        :class="inputClass"
        :value="option.value"
        :checked="selected.includes(option.value)"
        :name="name"
        :disabled="disabled || option.disabled === true"
        :aria-invalid="control.invalid.value ? 'true' : undefined"
        @change="onOptionChange(option, $event)"
      />
      <span class="form-check-label">{{ option.label }}</span>
      <span v-if="option.description" class="form-check-description">{{ option.description }}</span>
    </label>
  </div>
  <label v-else :class="checkClass" v-bind="split.root.value">
    <input
      :id="control.id.value"
      type="checkbox"
      :class="inputClass"
      :checked="model === true"
      :name="name"
      :disabled="disabled"
      :required="control.required.value"
      :aria-invalid="control.invalid.value ? 'true' : undefined"
      :aria-describedby="control.describedBy.value"
      v-bind="split.input.value"
      @change="onSingleChange"
    />
    <span
      v-if="label || $slots.default"
      :class="control.required.value ? 'form-check-label required' : 'form-check-label'"
      ><slot>{{ label }}</slot></span
    >
    <span v-if="description" class="form-check-description">{{ description }}</span>
  </label>
</template>
