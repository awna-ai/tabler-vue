<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  shallowRef,
  watch,
  type ComponentPublicInstance,
} from 'vue'
import { DropdownMenuItem } from 'reka-ui'
import TDropdown from './TDropdown.vue'
import { useTablerVue } from '../config/inject.js'
import { tabsVariants, type TabsVariant } from '../tokens/tabs.js'
import { fitNavItems, type TNavOverflowItem } from './nav-overflow.js'

const props = withDefaults(
  defineProps<{ items: readonly TNavOverflowItem[]; label: string; variant?: TabsVariant | undefined }>(),
  { variant: 'tabs' },
)
const model = defineModel<string | undefined>()
const emit = defineEmits<{ select: [value: string, event: Event] }>()
defineSlots<{ item?: (props: { item: TNavOverflowItem; active: boolean; menu: boolean }) => unknown }>()
const { locale } = useTablerVue()

interface Measurement {
  widths: ReadonlyMap<string, number>
  more: number
  gap: number
  available: number
}

const list = ref<HTMLUListElement | null>(null)
const moreItem = ref<HTMLLIElement | null>(null)
const rowElements = new Map<string, HTMLElement>()
const measured = shallowRef<Measurement | null>(null)
// A measuring pass renders every item and the trigger in one unwrapped row. Vue patches it, the pass reads it and Vue
// patches the fitted row, all in microtasks before the browser paints, so the pass itself is never seen. A resize is
// fitted one frame late (see check), so a row that narrows shows its old fit for that one frame.
const measuring = ref(false)

const variant = computed(() => (Object.hasOwn(tabsVariants, props.variant) ? props.variant : 'tabs'))
const active = computed(() => props.items.findIndex((item) => item.value === model.value))
// The indexes the row keeps; null before the first measurement (the server's render: every item, wrapping as Tabler's
// nav does), and while an item is not measured yet.
const kept = computed<ReadonlySet<number> | null>(() => {
  const last = measured.value
  if (!last) return null
  const widths: number[] = []
  for (const item of props.items) {
    const width = last.widths.get(item.value)
    if (width === undefined) return null
    widths.push(width)
  }
  return new Set(fitNavItems(widths, last.more, last.gap, last.available, active.value))
})
const rowItems = computed(() =>
  props.items.filter((_, index) => measuring.value || !kept.value || kept.value.has(index)),
)
// The menu keeps its items through a measuring pass, so focus inside an open menu stays where it is.
const menuItems = computed(() => props.items.filter((_, index) => kept.value && !kept.value.has(index)))
const showMore = computed(() => measuring.value || menuItems.value.length > 0)

function setRow(value: string, element: Element | ComponentPublicInstance | null): void {
  if (element instanceof HTMLElement) rowElements.set(value, element)
  else rowElements.delete(value)
}

function choose(item: TNavOverflowItem, event: Event): void {
  if (item.disabled === true) return
  // A modified press on a link opens or downloads it elsewhere, so this page's current item stays as it is.
  const modified =
    event instanceof MouseEvent && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
  if (item.href !== undefined && modified) return
  model.value = item.value
  emit('select', item.value, event)
}

const pixels = (value: string) => Number.parseFloat(value) || 0
function outerWidth(element: Element): number {
  const style = getComputedStyle(element)
  return element.getBoundingClientRect().width + pixels(style.marginLeft) + pixels(style.marginRight)
}
function rowBox(row: HTMLElement): { available: number; gap: number } {
  const style = getComputedStyle(row)
  const edges = [style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth]
  return {
    available: row.getBoundingClientRect().width - edges.reduce((sum, edge) => sum + pixels(edge), 0),
    gap: pixels(style.columnGap),
  }
}

let mounted = false
let pass = 0
async function remeasure(): Promise<void> {
  const current = ++pass
  measuring.value = true
  await nextTick()
  // A newer pass, or an unmount, owns the result.
  if (!mounted || current !== pass) return
  const row = list.value
  if (row) {
    const widths = new Map<string, number>()
    for (const [value, element] of rowElements) widths.set(value, outerWidth(element))
    measured.value = { widths, more: moreItem.value ? outerWidth(moreItem.value) : 0, ...rowBox(row) }
  }
  measuring.value = false
}

// Half a pixel absorbs sub-pixel noise between reads.
const moved = (from: number | undefined, to: number) => from === undefined || Math.abs(to - from) > 0.5

// A resize is read in the next animation frame: changing the row inside the observer's own callback would resize
// what it observes again in the same frame, which the browser reports as a ResizeObserver loop.
let frame = 0
function check(): void {
  frame = 0
  const row = list.value
  const last = measured.value
  if (!mounted || measuring.value || !row || !last) return
  for (const [value, element] of rowElements) {
    if (moved(last.widths.get(value), outerWidth(element))) return void remeasure()
  }
  if (moreItem.value && moved(last.more, outerWidth(moreItem.value))) return void remeasure()
  const box = rowBox(row)
  // Only a real change is written, so a read that finds nothing new renders nothing and observes nothing new.
  if (moved(last.available, box.available) || moved(last.gap, box.gap)) measured.value = { ...last, ...box }
}
function schedule(): void {
  if (!frame) frame = requestAnimationFrame(check)
}

let observer: ResizeObserver | undefined
const observed = new Set<Element>()
// The row itself (its width) and each item it shows (their own widths, which change with slot content or fonts).
function observe(): void {
  if (!observer) return
  const current = new Set<Element>(rowElements.values())
  if (list.value) current.add(list.value)
  if (moreItem.value) current.add(moreItem.value)
  for (const element of observed) {
    if (current.has(element)) continue
    observer.unobserve(element)
    observed.delete(element)
  }
  for (const element of current) {
    if (observed.has(element)) continue
    observer.observe(element)
    observed.add(element)
  }
}

// What an item's width depends on: its label, whether it is a link, whether it is disabled, the nav style and the
// trigger's text. Only those fields are read, so an app's own extra fields on an item never reach the key. A hidden
// item's slot content is not read until a pass renders it again, nor is a field of the app's own that only the slot
// reads: a shown item's observer sees such a change, a hidden item's width stays as measured.
watch(
  () =>
    JSON.stringify([
      variant.value,
      locale.value.more,
      props.items.map((item) => [item.value, item.label, item.href !== undefined, item.disabled === true]),
    ]),
  () => {
    if (mounted) void remeasure()
  },
)
onMounted(() => {
  mounted = true
  if (typeof ResizeObserver !== 'undefined') observer = new ResizeObserver(schedule)
  observe()
  void remeasure()
})
onUpdated(observe)
onBeforeUnmount(() => {
  mounted = false
  observer?.disconnect()
  observed.clear()
  if (frame) cancelAnimationFrame(frame)
  frame = 0
})
</script>

<template>
  <nav :aria-label="label">
    <ul
      ref="list"
      :class="['nav', tabsVariants[variant], { 'flex-nowrap text-nowrap': measuring || measured !== null }]"
    >
      <li
        v-for="item in rowItems"
        :key="item.value"
        :ref="(element) => setRow(item.value, element)"
        class="nav-item"
      >
        <a
          v-if="item.href !== undefined"
          :class="['nav-link', { active: item.value === model, disabled: item.disabled === true }]"
          :href="item.disabled === true ? undefined : item.href"
          :aria-current="item.value === model ? 'page' : undefined"
          :aria-disabled="item.disabled === true ? 'true' : undefined"
          @click="choose(item, $event)"
        >
          <slot name="item" :item="item" :active="item.value === model" :menu="false">{{ item.label }}</slot>
        </a>
        <button
          v-else
          type="button"
          :class="['nav-link', { active: item.value === model }]"
          :disabled="item.disabled === true"
          :aria-current="item.value === model ? 'true' : undefined"
          @click="choose(item, $event)"
        >
          <slot name="item" :item="item" :active="item.value === model" :menu="false">{{ item.label }}</slot>
        </button>
      </li>
      <li v-if="showMore" ref="moreItem" key="more" class="nav-item dropdown">
        <TDropdown align="end">
          <template #trigger>
            <button type="button" class="nav-link dropdown-toggle">{{ locale.more }}</button>
          </template>
          <DropdownMenuItem
            v-for="item in menuItems"
            :key="item.value"
            :as="item.href === undefined ? 'div' : 'a'"
            class="dropdown-item"
            :class="{ disabled: item.disabled === true }"
            :disabled="item.disabled === true"
            :href="item.href === undefined || item.disabled === true ? undefined : item.href"
            @click="choose(item, $event)"
          >
            <slot name="item" :item="item" :active="false" :menu="true">{{ item.label }}</slot>
          </DropdownMenuItem>
        </TDropdown>
      </li>
    </ul>
  </nav>
</template>
