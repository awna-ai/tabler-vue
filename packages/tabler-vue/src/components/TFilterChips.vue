<script setup lang="ts">
import { computed, nextTick, ref, type ComponentPublicInstance } from 'vue'
import TDropdownPanel from './TDropdownPanel.vue'
import FilterEditor from './FilterEditor.vue'
import { useTablerVue } from '../config/inject.js'
import { format } from '../config/format.js'
import { clauseText } from '../table/filters.js'
import type { FilterClause, FilterField } from '../table/types.js'

const props = defineProps<{ fields: readonly FilterField[] }>()
const clauses = defineModel<FilterClause[]>({ default: () => [] })
const { locale } = useTablerVue()
const usedKeys = computed(() => new Set(clauses.value.map((clause) => clause.field)))
const available = computed(() => props.fields.filter((field) => !usedKeys.value.has(field.key)))
const shown = computed(() => {
  const seen = new Set<string>()
  return clauses.value.flatMap((clause, index) => {
    const field = props.fields.find((field) => field.key === clause.field)
    if (!field || seen.has(clause.field)) return []
    seen.add(clause.field)
    return [{ clause, field, index, text: clauseText(field, clause, locale.value) }]
  })
})
const editButtons = new Map<string, HTMLElement>()
const addButton = ref<HTMLButtonElement | null>(null)
let pendingTarget: string | undefined
function setEditButton(key: string, element: Element | ComponentPublicInstance | null) {
  if (element instanceof HTMLElement) editButtons.set(key, element)
  else editButtons.delete(key)
}
function apply(clause: FilterClause, close: () => void, index?: number) {
  clauses.value =
    index === undefined
      ? [...clauses.value, clause]
      : clauses.value.map((current, i) => (i === index ? clause : current))
  pendingTarget = clause.field
  close()
}
function afterClose(event: Event) {
  if (pendingTarget === undefined) return
  const target = editButtons.get(pendingTarget)
  if (target) {
    event.preventDefault()
    target.focus()
  }
  pendingTarget = undefined
}
async function remove(index: number) {
  const position = shown.value.findIndex((item) => item.index === index)
  const target = shown.value[position + 1]?.field.key ?? shown.value[position - 1]?.field.key
  clauses.value = clauses.value.filter((_, i) => i !== index)
  await nextTick()
  if (target !== undefined) editButtons.get(target)?.focus()
  else addButton.value?.focus()
}
async function clear() {
  clauses.value = []
  await nextTick()
  addButton.value?.focus()
}
</script>

<template>
  <div class="d-flex flex-wrap align-items-center gap-2">
    <span v-for="item in shown" :key="item.field.key" class="tag">
      <TDropdownPanel @close-auto-focus="afterClose">
        <template #trigger>
          <button
            :ref="(element) => setEditButton(item.field.key, element)"
            type="button"
            class="bg-transparent border-0 p-0 text-reset"
          >
            {{ item.text }}
          </button>
        </template>
        <template #default="{ close }">
          <FilterEditor
            :fields="[item.field]"
            :clause="item.clause"
            @apply="apply($event, close, item.index)"
          />
        </template>
      </TDropdownPanel>
      <button
        type="button"
        class="btn-close"
        :aria-label="format(locale.removeFilter, { label: item.text })"
        @click="remove(item.index)"
      ></button>
    </span>
    <TDropdownPanel @close-auto-focus="afterClose">
      <template #trigger>
        <button ref="addButton" type="button" class="btn btn-sm" :disabled="available.length === 0">
          {{ locale.addFilter }}
        </button>
      </template>
      <template #default="{ close }">
        <FilterEditor :fields="available" @apply="apply($event, close)" />
      </template>
    </TDropdownPanel>
    <button v-if="shown.length" type="button" class="btn btn-link btn-sm" @click="clear">
      {{ locale.clearFilters }}
    </button>
  </div>
</template>
