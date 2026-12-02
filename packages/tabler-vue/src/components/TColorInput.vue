<script setup lang="ts">
import { useId, useTemplateRef } from 'vue'
import { useFieldControl } from '../form/field.js'
import { useChoiceGroup, type TColorInputOption } from '../form/choice.js'
import { colorInputColors } from '../tokens/form.js'

const props = withDefaults(
  defineProps<{
    label: string
    options: readonly TColorInputOption[]
    multiple?: boolean | undefined
    rounded?: boolean | undefined
    name?: string | undefined
    disabled?: boolean | undefined
    invalid?: boolean | undefined
    valid?: boolean | undefined
  }>(),
  {
    multiple: false,
    rounded: false,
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

// A swatch has no text, so in the template each option's label names its input (`aria-label`). Tabler draws a dark check
// mark on a light swatch (`form-colorinput-light`), which its white check mark would not show on.
const isLight = (option: TColorInputOption): boolean => option.color === 'white' || option.color === 'light'
const paints = (option: TColorInputOption): boolean => Object.hasOwn(colorInputColors, option.color)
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
    <div class="row g-2">
      <div v-for="option in options" :key="option.value" class="col-auto">
        <label :class="isLight(option) ? 'form-colorinput form-colorinput-light' : 'form-colorinput'">
          <input
            :type="multiple ? 'checkbox' : 'radio'"
            class="form-colorinput-input"
            :value="option.value"
            :checked="isChosen(option.value)"
            :name="inputName"
            :disabled="disabled || option.disabled === true"
            :required="multiple ? undefined : control.required.value"
            :aria-label="option.label"
            :aria-invalid="control.invalid.value ? 'true' : undefined"
            @change="onChange(option.value, $event)"
          />
          <span
            :class="[
              'form-colorinput-color',
              paints(option) ? colorInputColors[option.color] : '',
              rounded ? 'rounded-circle' : '',
            ]"
          ></span>
        </label>
      </div>
    </div>
  </div>
</template>
