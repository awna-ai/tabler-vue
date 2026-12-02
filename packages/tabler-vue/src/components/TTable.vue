<script setup lang="ts">
import { computed, h, type FunctionalComponent } from 'vue'
import TAsyncState from './TAsyncState.vue'
import type { AsyncState } from './async-state.js'
import type { TableColumn } from './table.js'
import type { TableSort } from '../table/types.js'
import { tableAlignClasses, tableSortClasses } from '../tokens/table.js'

interface Props {
  columns: readonly TableColumn[]
  rows: readonly object[]
  rowKey?: string | undefined
  state?: AsyncState | undefined
  error?: string | undefined
  retrying?: boolean | undefined
  keepContent?: boolean | undefined
  emptyTitle?: string | undefined
  emptyText?: string | undefined
  responsive?: boolean | undefined
  stickyHeader?: boolean | undefined
  card?: boolean | undefined
  clickableRows?: boolean | undefined
}
const props = withDefaults(defineProps<Props>(), { rowKey: 'id', state: 'ready' })
const sort = defineModel<TableSort | null>('sort', { default: null })
const emit = defineEmits<{
  'row-click': [row: Readonly<Record<string, unknown>>, index: number]
  retry: []
}>()
defineSlots<{
  toolbar?: () => unknown
  [name: `header-${string}`]: (props: { column: TableColumn }) => unknown
  [name: `cell-${string}`]: (props: {
    row: Readonly<Record<string, unknown>>
    value: unknown
    index: number
  }) => unknown
  empty?: () => unknown
  'empty-action'?: () => unknown
  illustration?: () => unknown
  footer?: () => unknown
}>()
const TableWrapper: FunctionalComponent<{ responsive: boolean }> = (props, { slots }) =>
  props.responsive
    ? h('div', { class: 'table-responsive', tabindex: 0 }, slots.default?.())
    : slots.default?.()
function asRecord(row: object): Readonly<Record<string, unknown>> {
  return row as Readonly<Record<string, unknown>>
}
const recordRows = computed(() => props.rows.map(asRecord))
const stateProps = computed(() => ({
  ...(props.error !== undefined ? { error: props.error } : {}),
  ...(props.emptyTitle !== undefined ? { emptyTitle: props.emptyTitle } : {}),
  ...(props.emptyText !== undefined ? { emptyText: props.emptyText } : {}),
}))
const effectiveState = computed(() =>
  props.state === 'ready' && props.rows.length === 0 ? 'empty' : props.state,
)
const showRows = computed(
  () => effectiveState.value === 'ready' || (effectiveState.value === 'error' && props.keepContent),
)
function cycleSort(key: string) {
  sort.value =
    sort.value?.key !== key ? { key, dir: 'asc' } : sort.value.dir === 'asc' ? { key, dir: 'desc' } : null
}
function ariaSort(column: TableColumn) {
  if (!column.sortable || sort.value?.key !== column.key) return undefined
  return sort.value.dir === 'asc' ? 'ascending' : 'descending'
}
function headerStyle(column: TableColumn) {
  return typeof column.width === 'number' && Number.isFinite(column.width) && column.width > 0
    ? { width: `${String(column.width)}px` }
    : undefined
}
function value(row: Readonly<Record<string, unknown>>, key: string): unknown {
  return Object.hasOwn(row, key) ? row[key] : undefined
}
function text(value: unknown) {
  const displayValue = value
  if (value == null) return ''
  return String(displayValue)
}
function key(row: Readonly<Record<string, unknown>>, index: number) {
  const candidate = value(row, props.rowKey)
  if (typeof candidate === 'string') return `s:${candidate}`
  if (typeof candidate === 'number') return `n:${String(candidate)}`
  return `i:${String(index)}`
}
function clickRow(event: MouseEvent, row: Readonly<Record<string, unknown>>, index: number) {
  const target = event.target
  const tr = event.currentTarget
  if (!(target instanceof Element) || !(tr instanceof HTMLTableRowElement)) return
  const interactive = target.closest(
    'a[href], button, input, select, textarea, label, summary, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="link"], [role="menuitem"], [role="checkbox"], [role="switch"], [role="radio"], [role="tab"], [role="option"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="combobox"], [role="slider"], [role="spinbutton"], [role="textbox"], [tabindex]',
  )
  if (interactive && interactive !== tr && tr.contains(interactive)) return
  emit('row-click', row, index)
}
function keyRow(event: KeyboardEvent, row: Readonly<Record<string, unknown>>, index: number) {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.isComposing)
    return
  if (event.key === 'Enter' && event.target === event.currentTarget) emit('row-click', row, index)
}
</script>

<template>
  <div v-bind="card ? { class: 'card' } : {}">
    <div v-if="$slots.toolbar" :class="card ? 'card-header' : 'mb-3'"><slot name="toolbar" /></div>
    <TableWrapper :responsive="responsive">
      <table
        class="table table-vcenter"
        :class="{ 'card-table': card, 'table-hover': clickableRows }"
        :aria-busy="effectiveState === 'loading' ? 'true' : undefined"
      >
        <thead
          v-bind="
            stickyHeader
              ? {
                  class: 'sticky-top',
                  style: { backgroundColor: 'var(--tblr-bg-surface)', zIndex: 100 },
                }
              : {}
          "
        >
          <tr>
            <th
              v-for="column in columns"
              :key="column.key"
              :class="
                column.align && Object.hasOwn(tableAlignClasses, column.align)
                  ? tableAlignClasses[column.align]
                  : undefined
              "
              :style="headerStyle(column)"
              :aria-sort="ariaSort(column)"
            >
              <button
                v-if="column.sortable"
                type="button"
                class="table-sort"
                :class="
                  sort?.key === column.key && Object.hasOwn(tableSortClasses, sort.dir)
                    ? tableSortClasses[sort.dir]
                    : undefined
                "
                @click="cycleSort(column.key)"
              >
                <slot :name="`header-${column.key}`" :column="column">
                  <span v-if="column.hideLabel" class="visually-hidden">{{ column.label }}</span>
                  <template v-else>{{ column.label }}</template>
                </slot>
              </button>
              <slot v-else :name="`header-${column.key}`" :column="column">
                <span v-if="column.hideLabel" class="visually-hidden">{{ column.label }}</span>
                <template v-else>{{ column.label }}</template>
              </slot>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="effectiveState !== 'ready'">
            <td :colspan="columns.length || 1">
              <TAsyncState
                :state="effectiveState"
                v-bind="stateProps"
                :retrying="retrying"
                :keep-content="false"
                @retry="emit('retry')"
              >
                <template v-if="$slots.empty" #empty><slot name="empty" /></template>
                <template v-if="$slots['empty-action']" #empty-action><slot name="empty-action" /></template>
                <template v-if="$slots.illustration" #illustration><slot name="illustration" /></template>
              </TAsyncState>
            </td>
          </tr>
          <template v-if="showRows">
            <tr
              v-for="(row, index) in recordRows"
              :key="key(row, index)"
              :tabindex="clickableRows ? 0 : undefined"
              :class="clickableRows ? 'cursor-pointer' : undefined"
              v-on="
                clickableRows
                  ? {
                      click: (event: MouseEvent) => clickRow(event, row, index),
                      keydown: (event: KeyboardEvent) => keyRow(event, row, index),
                    }
                  : {}
              "
            >
              <td
                v-for="column in columns"
                :key="column.key"
                :class="
                  column.align && Object.hasOwn(tableAlignClasses, column.align)
                    ? tableAlignClasses[column.align]
                    : undefined
                "
              >
                <slot :name="`cell-${column.key}`" :row="row" :value="value(row, column.key)" :index="index">
                  {{ text(value(row, column.key)) }}
                </slot>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </TableWrapper>
    <div v-if="$slots.footer" :class="card ? 'card-footer' : 'mt-3'"><slot name="footer" /></div>
  </div>
</template>
