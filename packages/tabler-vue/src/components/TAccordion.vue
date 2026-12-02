<script setup lang="ts">
import { computed, useId } from 'vue'
import { AccordionHeader, AccordionItem, AccordionRoot, AccordionTrigger } from 'reka-ui'
import CollapsePanel from './CollapsePanel.vue'
import { headingTags, type HeadingLevel } from '../tokens/heading.js'
import {
  accordionToggles,
  accordionVariants,
  type AccordionToggle,
  type AccordionVariant,
  type TAccordionItem,
} from '../tokens/accordion.js'

const props = withDefaults(
  defineProps<{
    items: readonly TAccordionItem[]
    multiple?: boolean | undefined
    variant?: AccordionVariant | undefined
    inverted?: boolean | undefined
    toggle?: AccordionToggle | undefined
    level?: HeadingLevel | undefined
  }>(),
  { multiple: false, variant: undefined, inverted: false, toggle: 'chevron', level: 2 },
)
const model = defineModel<string | string[] | undefined>()
defineSlots<{
  title?: (props: { item: TAccordionItem; open: boolean }) => unknown
  icon?: (props: { item: TAccordionItem; open: boolean }) => unknown
  panel?: (props: { item: TAccordionItem; open: boolean }) => unknown
}>()

// The open sections as a list, whatever shape the model has: one mode reads a list's first value, the other a lone
// value as a one-item list.
const openValues = computed<string[]>(() => {
  const value = model.value
  if (value === undefined) return []
  const list = Array.isArray(value) ? value : [value]
  return props.multiple ? list : list.slice(0, 1)
})
const isOpen = (item: TAccordionItem) => openValues.value.includes(item.value)
// Reka always runs in its multiple mode with a list it never owns: its single mode keeps a copy of its own while
// nothing is open, which drifts from the panels when a parent declines an update. One open section is this
// component's rule: a press asks for the section it adds, or for none when it closes the open one.
function select(value: string | string[] | undefined): void {
  const list = Array.isArray(value) ? value : []
  model.value = props.multiple ? list : list.find((candidate) => !openValues.value.includes(candidate))
}

const rootClass = computed(() => [
  props.variant !== undefined && Object.hasOwn(accordionVariants, props.variant)
    ? accordionVariants[props.variant]
    : '',
  props.inverted ? 'accordion-inverted' : '',
])
const toggleClass = computed(() =>
  Object.hasOwn(accordionToggles, props.toggle) ? accordionToggles[props.toggle] : accordionToggles.chevron,
)
const plus = computed(() => toggleClass.value === accordionToggles.plus)
const headingTag = computed(() =>
  Object.hasOwn(headingTags, props.level) ? headingTags[props.level] : headingTags[2],
)

// The panels are the library's own (Reka's content would race the height transition), so each header button and
// panel gets its ids here, by position.
const base = useId()
const buttonId = (index: number) => `${base}-${String(index)}-button`
const panelId = (index: number) => `${base}-${String(index)}-panel`
</script>

<template>
  <AccordionRoot
    class="accordion"
    :class="rootClass"
    type="multiple"
    collapsible
    :model-value="openValues"
    @update:model-value="select"
  >
    <AccordionItem
      v-for="(item, index) in items"
      :key="item.value"
      :value="item.value"
      :disabled="item.disabled === true"
      class="accordion-item"
    >
      <AccordionHeader :as="headingTag" class="accordion-header">
        <AccordionTrigger
          :id="buttonId(index)"
          class="accordion-button"
          :class="{ collapsed: !isOpen(item) }"
          :aria-controls="panelId(index)"
        >
          <span v-if="$slots.icon" class="accordion-button-icon"
            ><slot name="icon" :item="item" :open="isOpen(item)"
          /></span>
          <slot name="title" :item="item" :open="isOpen(item)">{{ item.title }}</slot>
          <span :class="toggleClass">
            <svg
              class="icon"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <template v-if="plus">
                <path d="M12 5l0 14" />
                <path d="M5 12l14 0" />
              </template>
              <path v-else d="M6 9l6 6l6 -6" />
            </svg>
          </span>
        </AccordionTrigger>
      </AccordionHeader>
      <CollapsePanel
        :id="panelId(index)"
        :open="isOpen(item)"
        class="accordion-collapse"
        role="region"
        :aria-labelledby="buttonId(index)"
      >
        <div class="accordion-body"><slot name="panel" :item="item" :open="isOpen(item)" /></div>
      </CollapsePanel>
    </AccordionItem>
  </AccordionRoot>
</template>
