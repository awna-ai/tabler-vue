<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { useTablerVue } from '../config/inject.js'
import { buttonColors, buttonSizes, type ButtonVariant } from '../tokens/button.js'
import type { TablerColor } from '../tokens/colors.js'
import type { TablerSize } from '../tokens/sizes.js'
import { loadClipboard } from '../widgets/clipboard.js'
import { useTablerWidget } from '../widgets/use-tabler-widget.js'

const props = withDefaults(
  defineProps<{
    /** The text a click copies. */
    text: string
    /** How long the copied word shows, in milliseconds; 0 keeps it until the text changes. */
    delay?: number | undefined
    color?: TablerColor | undefined
    variant?: ButtonVariant | undefined
    size?: TablerSize | undefined
  }>(),
  { delay: 2000, color: undefined, variant: 'solid', size: undefined },
)
const emit = defineEmits<{
  copied: []
  'copy-error': []
  'load-error': [reason: unknown]
}>()
defineSlots<{ default?: () => unknown; copied?: () => unknown }>()

const { locale } = useTablerVue()
const button = useTemplateRef<HTMLButtonElement>('button')
const colorClass = computed(() => {
  const { color, variant } = props
  if (color === undefined || !Object.hasOwn(buttonColors, variant)) return undefined
  const colors = buttonColors[variant]
  return Object.hasOwn(colors, color) ? colors[color] : undefined
})
const sizeClass = computed(() =>
  props.size !== undefined && Object.hasOwn(buttonSizes, props.size)
    ? buttonSizes[props.size] || undefined
    : undefined,
)

const { instance, error } = useTablerWidget(loadClipboard, button, () => ({
  text: props.text,
  delay: props.delay,
  target: null,
}))
watch(error, (reason) => {
  if (reason !== undefined) emit('load-error', reason)
})
// A new text or delay recreates the widget; the old one may have been showing the copied word, which disposing it
// leaves in place. Each new instance starts from the label.
watch(instance, (next) => next?.reset())

function onCopied(): void {
  emit('copied')
}
function onCopyError(): void {
  emit('copy-error')
}
// Tabler fires namespaced events, which a template listener cannot name.
onMounted(() => {
  button.value?.addEventListener('copied.bs.clipboard', onCopied)
  button.value?.addEventListener('error.bs.clipboard', onCopyError)
})
onBeforeUnmount(() => {
  button.value?.removeEventListener('copied.bs.clipboard', onCopied)
  button.value?.removeEventListener('error.bs.clipboard', onCopyError)
})
</script>

<template>
  <button ref="button" type="button" class="btn" :class="[colorClass, sizeClass]">
    <span class="clipboard-label"
      ><slot>{{ locale.copy }}</slot></span
    ><span class="clipboard-feedback" hidden role="status"
      ><slot name="copied">{{ locale.copied }}</slot></span
    >
  </button>
</template>
