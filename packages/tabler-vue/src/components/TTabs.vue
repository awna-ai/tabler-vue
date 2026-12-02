<script setup lang="ts">
import { computed, h, type FunctionalComponent } from 'vue'
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui'
import { tabsCardHeaderVariants, tabsVariants, type TTabsItem, type TabsVariant } from '../tokens/tabs.js'

const props = withDefaults(
  defineProps<{
    items: readonly TTabsItem[]
    variant?: TabsVariant | undefined
    card?: boolean | undefined
    fill?: boolean | undefined
    label?: string | undefined
    keepMounted?: boolean | undefined
  }>(),
  { variant: 'tabs', card: false, fill: false, label: undefined, keepMounted: false },
)
const model = defineModel<string | undefined>()
defineSlots<{
  tab?: (props: { item: TTabsItem; active: boolean }) => unknown
  panel?: (props: { item: TTabsItem; active: boolean }) => unknown
}>()

// Reka builds each tab's and panel's id from its value, and an id with whitespace breaks `aria-controls`, so Reka
// gets each value with every whitespace character and `%` escaped as `%` and four hex digits (one-to-one, and it never
// throws, unlike encodeURIComponent on a lone surrogate); the model keeps the app's own value.
const key = (value: string) =>
  value.replace(/[%\s]/g, (character) => `%${character.charCodeAt(0).toString(16).padStart(4, '0')}`)

// A value no tab has, or none at all, shows the first enabled tab without writing it back.
const shown = computed(() => {
  const item =
    props.items.find((candidate) => candidate.value === model.value) ??
    props.items.find((candidate) => !candidate.disabled)
  return item?.value
})
// With no enabled tab, Reka gets no value and selects none.
const selection = computed(() => (shown.value === undefined ? {} : { modelValue: key(shown.value) }))
function select(value: string | number): void {
  const item = props.items.find((candidate) => key(candidate.value) === value)
  if (item && item.value !== model.value) model.value = item.value
}
const variant = computed(() => (Object.hasOwn(tabsVariants, props.variant) ? props.variant : 'tabs'))
const listClass = computed(() => [
  tabsVariants[variant.value],
  props.card ? tabsCardHeaderVariants[variant.value] : '',
  props.fill ? 'nav-fill' : '',
])

// In a card, the tab list sits in the card header and the panels in the card body; elsewhere both stand bare.
const Section: FunctionalComponent<{ part: 'card-header' | 'card-body' }> = ({ part }, { slots }) =>
  props.card ? h('div', { class: part }, slots.default?.()) : slots.default?.()
</script>

<template>
  <TabsRoot :class="{ card }" v-bind="selection" :unmount-on-hide="!keepMounted" @update:model-value="select">
    <Section part="card-header">
      <TabsList as="ul" class="nav" :class="listClass" :aria-label="label">
        <li v-for="item in items" :key="item.value" class="nav-item" role="presentation">
          <TabsTrigger
            :value="key(item.value)"
            :disabled="item.disabled === true"
            class="nav-link"
            :class="{ active: item.value === shown }"
          >
            <slot name="tab" :item="item" :active="item.value === shown">{{ item.label }}</slot>
          </TabsTrigger>
        </li>
      </TabsList>
    </Section>
    <Section part="card-body">
      <div class="tab-content">
        <TabsContent
          v-for="item in items"
          :key="item.value"
          :value="key(item.value)"
          class="tab-pane"
          :class="{ 'active show': item.value === shown }"
        >
          <slot name="panel" :item="item" :active="item.value === shown" />
        </TabsContent>
      </div>
    </Section>
  </TabsRoot>
</template>
