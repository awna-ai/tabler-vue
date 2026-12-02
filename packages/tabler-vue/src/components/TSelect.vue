<script setup lang="ts">
import {
  computed,
  getCurrentInstance,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  useTemplateRef,
} from 'vue'
import { useFieldControl } from '../form/field.js'
import type { TSelectOption } from '../form/choice.js'
import type { TablerSize } from '../tokens/sizes.js'
import { selectSizes } from '../tokens/form.js'

const props = withDefaults(
  defineProps<{
    options?: readonly TSelectOption[] | undefined
    placeholder?: string | undefined
    size?: TablerSize | undefined
    disabled?: boolean | undefined
    invalid?: boolean | undefined
    valid?: boolean | undefined
  }>(),
  { options: undefined, placeholder: undefined, size: 'md', disabled: false, invalid: false, valid: false },
)
const model = defineModel<string | undefined>()
defineSlots<{ default?: () => unknown }>()
const control = useFieldControl(props)
const select = useTemplateRef<HTMLSelectElement>('select')

// An empty model is the placeholder's value, so the placeholder shows while nothing is chosen.
const current = computed(() => model.value ?? '')
const selectClass = computed(() => [
  'form-select',
  Object.hasOwn(selectSizes, props.size) ? selectSizes[props.size] : selectSizes.md,
  control.invalid.value ? 'is-invalid' : '',
  control.valid.value ? 'is-valid' : '',
])

// The select follows the model, whoever renders the options. Vue patches an option's `selected` only when its bound
// value changes, and slotted options carry none, so after each render, after the options change (a child component
// may render them later), and after a parent that rejects or changes a choice has had its say, the matching option is
// chosen by hand. A model that matches no option chooses none, as Vue's own `v-model` on a select does, so an empty
// bound model never shows (or submits) an option the app did not choose. With no `v-model` at all and no placeholder,
// the browser's own default stands until the user chooses: the last option marked `selected`, or the first enabled one.
const instance = getCurrentInstance()
function isBound(): boolean {
  const raw = instance?.vnode.props
  return raw != null && ('modelValue' in raw || 'model-value' in raw)
}
const isEnabled = (option: HTMLOptionElement): boolean =>
  !option.disabled && !(option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled)
function sync(): void {
  const element = select.value
  if (!element) return
  const options = [...element.options]
  if (model.value === undefined && props.placeholder === undefined && !isBound()) {
    const marked = options.map((option) => option.defaultSelected).lastIndexOf(true)
    element.selectedIndex = marked === -1 ? options.findIndex(isEnabled) : marked
  } else {
    element.selectedIndex = options.findIndex((option) => option.value === current.value)
  }
}
let observer: MutationObserver | undefined
onMounted(() => {
  sync()
  if (select.value) {
    observer = new MutationObserver(sync)
    // An option patched in place (a new `value`, label or text) changes attributes or text, not the children.
    observer.observe(select.value, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['value', 'label', 'disabled', 'selected'],
    })
  }
})
onUpdated(sync)
onBeforeUnmount(() => observer?.disconnect())
function onChange(event: Event): void {
  model.value = (event.target as HTMLSelectElement).value
  void nextTick(sync)
}
</script>

<template>
  <select
    :id="control.id.value"
    ref="select"
    :class="selectClass"
    :disabled="disabled"
    :required="control.required.value"
    :aria-invalid="control.invalid.value ? 'true' : undefined"
    :aria-describedby="control.describedBy.value"
    @change="onChange"
  >
    <option v-if="placeholder !== undefined" value="" :selected="current === ''">{{ placeholder }}</option>
    <template v-if="options">
      <option
        v-for="option in options"
        :key="option.value"
        :value="option.value"
        :disabled="option.disabled === true"
        :selected="current === option.value"
      >
        {{ option.label }}
      </option>
    </template>
    <slot v-else />
  </select>
</template>
