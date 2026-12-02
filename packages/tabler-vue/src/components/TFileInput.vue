<script setup lang="ts">
import { computed, nextTick, onMounted, useTemplateRef, watch } from 'vue'
import { useFieldControl } from '../form/field.js'
import type { TablerSize } from '../tokens/sizes.js'
import { controlSizes } from '../tokens/form.js'

const props = withDefaults(
  defineProps<{
    multiple?: boolean | undefined
    accept?: string | undefined
    size?: TablerSize | undefined
    disabled?: boolean | undefined
    invalid?: boolean | undefined
    valid?: boolean | undefined
  }>(),
  {
    multiple: false,
    accept: undefined,
    size: 'md',
    disabled: false,
    invalid: false,
    valid: false,
  },
)
// The chosen files, as a new array on each choice, in the order the browser lists them; empty when none is chosen.
const model = defineModel<readonly File[] | undefined>()
const control = useFieldControl(props)
const input = useTemplateRef<HTMLInputElement>('input')

const inputClass = computed(() => [
  'form-control',
  // A size outside the map reads `undefined` or a prototype member, and Vue's class binding drops either.
  controlSizes[props.size],
  control.invalid.value ? 'is-invalid' : '',
  control.valid.value ? 'is-valid' : '',
])

const showsModel = (shown: FileList | null, files: readonly File[]): boolean =>
  (shown?.length ?? 0) === files.length && files.every((file, index) => shown?.[index] === file)
// The input shows its model: an empty model clears it, and files the parent set or kept are written through a
// `DataTransfer`, the one way a page can set an input's files. A single input takes the model's first file only, as a
// browser's picker would, so a form never submits several files from it. Nothing runs on the server, and nothing is
// written where the DOM has no `DataTransfer` (some test DOMs).
function sync(): void {
  const element = input.value
  const files = (model.value ?? []).slice(0, props.multiple ? undefined : 1)
  if (!element || showsModel(element.files, files)) return
  if (files.length === 0) {
    element.value = ''
    return
  }
  if (typeof DataTransfer === 'undefined') return
  const transfer = new DataTransfer()
  for (const file of files) transfer.items.add(file)
  element.files = transfer.files
}
// After a choice, once the parent has answered: a parent that rejects or changes the files wins.
function onChange(event: Event): void {
  model.value = [...((event.target as HTMLInputElement).files ?? [])]
  void nextTick(sync)
}
onMounted(sync)
watch([model, () => props.multiple], sync, { flush: 'post' })
</script>

<template>
  <input
    :id="control.id.value"
    ref="input"
    type="file"
    :class="inputClass"
    :multiple="multiple"
    :accept="accept"
    :disabled="disabled"
    :required="control.required.value"
    :aria-invalid="control.invalid.value ? 'true' : undefined"
    :aria-describedby="control.describedBy.value"
    @change="onChange"
  />
</template>
