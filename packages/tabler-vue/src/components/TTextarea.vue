<script setup lang="ts">
import { computed } from 'vue'
import { useFieldControl } from '../form/field.js'
import type { TablerSize } from '../tokens/sizes.js'
import { controlSizes } from '../tokens/form.js'

const props = withDefaults(
  defineProps<{
    rows?: number | undefined
    size?: TablerSize | undefined
    readonly?: boolean | undefined
    disabled?: boolean | undefined
    invalid?: boolean | undefined
    valid?: boolean | undefined
  }>(),
  { rows: undefined, size: 'md', readonly: false, disabled: false, invalid: false, valid: false },
)
const model = defineModel<string | undefined>()
const control = useFieldControl(props)
const textareaClass = computed(() => [
  'form-control',
  // A size outside the map reads `undefined` or a prototype member, and Vue's class binding drops either.
  controlSizes[props.size],
  control.invalid.value ? 'is-invalid' : '',
  control.valid.value ? 'is-valid' : '',
])
</script>

<template>
  <textarea
    :id="control.id.value"
    v-model="model"
    :rows="rows"
    :class="textareaClass"
    :readonly="readonly"
    :disabled="disabled"
    :required="control.required.value"
    :aria-invalid="control.invalid.value ? 'true' : undefined"
    :aria-describedby="control.describedBy.value"
  ></textarea>
</template>
