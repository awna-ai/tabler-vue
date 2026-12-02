<script setup lang="ts">
import { computed, useId, useTemplateRef } from 'vue'
import { useFieldControl } from '../form/field.js'
import { useChoiceGroup, type TImageCheckOption } from '../form/choice.js'
import { imageCheckColumns } from '../tokens/form.js'

const props = withDefaults(
  defineProps<{
    label: string
    options: readonly TImageCheckOption[]
    multiple?: boolean | undefined
    columns?: keyof typeof imageCheckColumns | undefined
    captions?: boolean | undefined
    name?: string | undefined
    disabled?: boolean | undefined
    invalid?: boolean | undefined
    valid?: boolean | undefined
  }>(),
  {
    multiple: false,
    columns: 'auto',
    captions: false,
    name: undefined,
    disabled: false,
    invalid: false,
    valid: false,
  },
)
// One choice writes the chosen option's value; `multiple` writes the checked options' values (`useChoiceGroup`).
const model = defineModel<string | readonly string[] | undefined>()
defineSlots<{ image?: (props: { option: TImageCheckOption }) => unknown }>()
const control = useFieldControl(props)
const headingId = useId()
const group = useTemplateRef<HTMLElement>('group')
const { inputName, isChosen, onChange } = useChoiceGroup(props, model, group)
const columnClass = computed(() =>
  Object.hasOwn(imageCheckColumns, props.columns) ? imageCheckColumns[props.columns] : imageCheckColumns.auto,
)

// A picture is not a name, so in the template each option's label names its input (`aria-label`), whether or not its
// caption shows.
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
      <div v-for="option in options" :key="option.value" :class="columnClass">
        <label class="form-imagecheck">
          <input
            :type="multiple ? 'checkbox' : 'radio'"
            class="form-imagecheck-input"
            :value="option.value"
            :checked="isChosen(option.value)"
            :name="inputName"
            :disabled="disabled || option.disabled === true"
            :required="multiple ? undefined : control.required.value"
            :aria-label="option.label"
            :aria-invalid="control.invalid.value ? 'true' : undefined"
            @change="onChange(option.value, $event)"
          />
          <span class="form-imagecheck-figure">
            <span v-if="$slots.image" class="form-imagecheck-image"
              ><slot name="image" :option="option"
            /></span>
            <img v-else :src="option.src" alt="" class="form-imagecheck-image" />
            <span v-if="captions" class="form-imagecheck-caption">{{ option.label }}</span>
          </span>
        </label>
      </div>
    </div>
  </div>
</template>
