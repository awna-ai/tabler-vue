<script setup lang="ts">
import { computed, useId, useTemplateRef } from 'vue'
import { useFieldControl } from '../form/field.js'
import { useChoiceGroup, type TChoiceOption } from '../form/choice.js'
import { selectGroupVariants } from '../tokens/form.js'

const props = withDefaults(
  defineProps<{
    label: string
    options: readonly TChoiceOption[]
    multiple?: boolean | undefined
    variant?: keyof typeof selectGroupVariants | undefined
    vertical?: boolean | undefined
    name?: string | undefined
    disabled?: boolean | undefined
    invalid?: boolean | undefined
    valid?: boolean | undefined
  }>(),
  {
    multiple: false,
    variant: 'default',
    vertical: false,
    name: undefined,
    disabled: false,
    invalid: false,
    valid: false,
  },
)
// One choice writes the chosen option's value; `multiple` writes the checked options' values (`useChoiceGroup`).
const model = defineModel<string | readonly string[] | undefined>()
const control = useFieldControl(props)
const headingId = useId()
const group = useTemplateRef<HTMLElement>('group')
const { inputName, isChosen, onChange } = useChoiceGroup(props, model, group)

const groupClass = computed(() => [
  'form-selectgroup',
  Object.hasOwn(selectGroupVariants, props.variant)
    ? selectGroupVariants[props.variant]
    : selectGroupVariants.default,
  // `.form-selectgroup` is an inline flex box, so a stacked group also takes the full width, as Tabler's boxes do.
  props.vertical ? 'form-selectgroup-vertical d-flex' : '',
])
const boxes = computed(() => props.variant === 'boxes')
</script>

<template>
  <div
    ref="group"
    :role="multiple ? 'group' : 'radiogroup'"
    :aria-labelledby="headingId"
    :aria-describedby="control.describedBy.value"
  >
    <div :id="headingId" :class="control.required.value ? 'form-label required' : 'form-label'">
      {{ label }}
    </div>
    <div :class="groupClass">
      <label
        v-for="option in options"
        :key="option.value"
        :class="boxes ? 'form-selectgroup-item flex-fill' : 'form-selectgroup-item'"
      >
        <input
          :type="multiple ? 'checkbox' : 'radio'"
          class="form-selectgroup-input"
          :value="option.value"
          :checked="isChosen(option.value)"
          :name="inputName"
          :disabled="disabled || option.disabled === true"
          :required="multiple ? undefined : control.required.value"
          :aria-invalid="control.invalid.value ? 'true' : undefined"
          @change="onChange(option.value, $event)"
        />
        <span v-if="boxes" class="form-selectgroup-label d-flex align-items-center p-3">
          <span class="me-3"><span class="form-selectgroup-check"></span></span>
          <span class="form-selectgroup-label-content">
            <span class="form-selectgroup-title d-block">{{ option.label }}</span>
            <span v-if="option.description" class="d-block text-secondary">{{ option.description }}</span>
          </span>
        </span>
        <span v-else class="form-selectgroup-label">{{ option.label }}</span>
      </label>
    </div>
  </div>
</template>
