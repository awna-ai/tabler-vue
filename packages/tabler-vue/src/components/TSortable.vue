<script setup lang="ts" generic="T">
import { computed, nextTick, onMounted, shallowRef, useAttrs, useId, useTemplateRef, watch } from 'vue'
import { format } from '../config/format.js'
import { useTablerVue } from '../config/inject.js'
import { sortableItemClasses, sortableListClasses, type SortableVariant } from '../tokens/sortable.js'
import { withoutTablerData } from '../widgets/attrs.js'
import { loadSortable, type SortableConfig, type SortableUpdateEvent } from '../widgets/sortable.js'
import { useTablerWidget } from '../widgets/use-tabler-widget.js'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    /** The items, in their order; a drag or a keyboard move emits the new order. */
    modelValue: readonly T[]
    /** The list's accessible name. */
    label: string
    /** The property that tells items apart; an item that is not an object is its own key. */
    itemKey?: string | undefined
    tag?: 'div' | 'ul' | 'ol' | undefined
    variant?: SortableVariant | undefined
    /** A selector inside each item that starts a drag; without one the whole item does. */
    handle?: string | undefined
    /** How long the other items slide aside, in milliseconds; 0 when the user prefers reduced motion. */
    animation?: number | undefined
    disabled?: boolean | undefined
  }>(),
  {
    itemKey: 'id',
    tag: 'div',
    variant: 'plain',
    handle: undefined,
    animation: 150,
    disabled: false,
  },
)
const emit = defineEmits<{
  'update:modelValue': [value: T[]]
  sort: [move: { from: number; to: number }]
  'load-error': [reason: unknown]
}>()
defineSlots<{ item: (scope: { item: T; index: number }) => unknown }>()

const { locale } = useTablerVue()
const attrs = useAttrs()
const list = useTemplateRef<HTMLElement>('list')
const announcement = shallowRef('')
const reduceMotion = shallowRef(false)

// A list element's own children are list items; any other tag is a list by role.
const itemTag = computed(() => (props.tag === 'div' ? 'div' : 'li'))
const role = computed(() => (props.tag === 'div' ? 'list' : undefined))
const itemRole = computed(() => (props.tag === 'div' ? 'listitem' : undefined))
const listClass = computed(() =>
  Object.hasOwn(sortableListClasses, props.variant)
    ? sortableListClasses[props.variant] || undefined
    : undefined,
)
const itemClass = computed(() =>
  Object.hasOwn(sortableItemClasses, props.variant)
    ? sortableItemClasses[props.variant] || undefined
    : undefined,
)
// Tabler's Sortable reads SortableJS options from `data-sortable` and `data-bs-*` attributes on the list. One passed
// through could change an option or start a second widget, so both kinds are dropped (`data-bs…` with or without a
// hyphen, which Bootstrap reads alike).
const listAttrs = computed(() =>
  Object.fromEntries(
    Object.entries(withoutTablerData(attrs)).filter(([key]) => !/^\^?data-sortable$/i.test(key)),
  ),
)

function keyOf(item: T, index: number): PropertyKey {
  if (typeof item === 'object' && item !== null) {
    const key: unknown = (item as Record<string, unknown>)[props.itemKey]
    return typeof key === 'string' || typeof key === 'number' || typeof key === 'symbol' ? key : index
  }
  return typeof item === 'string' || typeof item === 'number' || typeof item === 'symbol' ? item : index
}

function move(from: number, to: number): boolean {
  const length = props.modelValue.length
  if (from < 0 || from >= length || to < 0 || to >= length) return false
  const next = [...props.modelValue]
  const [moved] = next.splice(from, 1) as [T]
  next.splice(to, 0, moved)
  emit('update:modelValue', next)
  emit('sort', { from, to })
  return true
}

// SortableJS moves the dragged node itself, but Vue owns these nodes. The node goes back before the sibling it had
// when the drag started (Vue's own anchors included), or by its old index when that sibling has gone, and the new order
// is emitted for Vue to render.
let dragNext: Node | null = null
function onStart(event: { item: HTMLElement }): void {
  dragNext = event.item.nextSibling
}
function onUpdate(event: SortableUpdateEvent): void {
  const { item, from, oldIndex, newIndex } = event
  const next = dragNext
  dragNext = null
  if (oldIndex === undefined || newIndex === undefined || oldIndex === newIndex) return
  if (next && next.parentNode === from) {
    from.insertBefore(item, next)
  } else {
    item.remove()
    from.insertBefore(item, from.children[oldIndex] ?? from.lastElementChild?.nextSibling ?? null)
  }
  move(oldIndex, newIndex)
}

// A key in a form control or editable text is that control's own (Alt+Down opens a select, for one).
function isOwnKeyTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName))
  )
}

// SortableJS has no keyboard support: Alt, alone, with an up or down arrow moves the item that holds the focus. A
// list inside an item of another owns every such key from its items, at its edges and while disabled too, so the outer
// list leaves a handled key alone.
function onKeydown(event: KeyboardEvent): void {
  if (event.defaultPrevented) return
  if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if ((event.key !== 'ArrowUp' && event.key !== 'ArrowDown') || isOwnKeyTarget(event.target)) return
  const element = list.value
  let item = event.target instanceof Element ? event.target : null
  while (item && item.parentElement !== element) item = item.parentElement
  if (!element || !item) return
  event.preventDefault()
  if (props.disabled) return
  const from = [...element.children].indexOf(item)
  const to = from + (event.key === 'ArrowUp' ? -1 : 1)
  if (from < 0 || to < 0 || to >= props.modelValue.length) return
  const focused = document.activeElement
  const total = props.modelValue.length
  if (!move(from, to)) return
  // Cleared first, and set in a later task, so a second move to the same place is a change a screen reader sees.
  announcement.value = ''
  setTimeout(() => {
    announcement.value = format(locale.value.sortableMoved, { position: to + 1, total })
  }, 50)
  // Vue moves the item's node to its new place, which can take the focus from it.
  void nextTick(() => {
    if (focused instanceof HTMLElement && focused.isConnected && document.activeElement !== focused) {
      focused.focus()
    }
  })
}

onMounted(() => {
  reduceMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
})

// A group of this list's own that neither gives nor takes, so no other SortableJS list on the page (the app's, or markup
// Tabler's page scan arms) can take one of Vue's nodes out of this one or drop a node into it.
const group = { name: `tabler-vue-sortable-${useId()}`, pull: false, put: false } as const

const { error } = useTablerWidget(loadSortable, list, (): SortableConfig => ({
  animation: reduceMotion.value ? 0 : props.animation,
  disabled: props.disabled,
  draggable: '>*',
  group,
  handle: props.handle || null,
  sort: true,
  onStart,
  onUpdate,
}))
watch(error, (reason) => {
  if (reason !== undefined) emit('load-error', reason)
})
</script>

<template>
  <component
    :is="tag"
    v-bind="listAttrs"
    ref="list"
    :class="listClass"
    :role="role"
    :aria-label="label"
    @keydown="onKeydown"
  >
    <component
      :is="itemTag"
      v-for="(item, index) in modelValue"
      :key="keyOf(item, index)"
      :class="itemClass"
      :role="itemRole"
      :tabindex="handle ? undefined : 0"
    >
      <slot name="item" :item="item" :index="index" />
    </component>
  </component>
  <span class="visually-hidden" role="status">{{ announcement }}</span>
</template>
