<script setup lang="ts">
import { computed, useId, useTemplateRef } from 'vue'
import { useFieldControl } from '../form/field.js'
import { choiceInputClass, resyncChecked, type TChoiceOption } from '../form/choice.js'

const props = withDefaults(
  defineProps<{
    label: string
    options: readonly TChoiceOption[]
    inline?: boolean | undefined
    name?: string | undefined
    disabled?: boolean | undefined
    invalid?: boolean | undefined
    valid?: boolean | undefined
  }>(),
  { inline: false, name: undefined, disabled: false, invalid: false, valid: false },
)
const model = defineModel<string | undefined>()
const control = useFieldControl(props)
const headingId = useId()
// Native radios that share a name are one group: Tab enters on the checked one, and arrow keys move and check,
// skipping disabled ones and wrapping. With no name of the app's, the group makes one, the same on the server.
const generatedName = useId()
const groupName = computed(() => props.name || generatedName)
const inputClass = computed(() => choiceInputClass(control.invalid.value, control.valid.value))
const checkClass = computed(() => (props.inline ? 'form-check form-check-inline' : 'form-check'))
const group = useTemplateRef<HTMLElement>('group')
function choose(option: TChoiceOption): void {
  model.value = option.value
  resyncChecked(
    () => group.value?.querySelectorAll('input') ?? [],
    (radio) => radio.value === model.value,
  )
}
</script>

<template>
  <div
    ref="group"
    role="radiogroup"
    :aria-labelledby="headingId"
    :aria-describedby="control.describedBy.value"
  >
    <div :id="headingId" :class="control.required.value ? 'form-label required' : 'form-label'">
      {{ label }}
    </div>
    <label v-for="option in options" :key="option.value" :class="checkClass">
      <input
        type="radio"
        :class="inputClass"
        :value="option.value"
        :checked="model === option.value"
        :name="groupName"
        :disabled="disabled || option.disabled === true"
        :required="control.required.value"
        :aria-invalid="control.invalid.value ? 'true' : undefined"
        @change="choose(option)"
      />
      <span class="form-check-label">{{ option.label }}</span>
      <span v-if="option.description" class="form-check-description">{{ option.description }}</span>
    </label>
  </div>
</template>
