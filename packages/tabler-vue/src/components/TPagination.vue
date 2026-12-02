<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useTablerVue } from '../config/inject.js'
import { format } from '../config/format.js'
import { pageItems } from '../table/filters.js'

const props = withDefaults(
  defineProps<{
    total: number
    pageSizeOptions?: readonly number[]
    summary?: boolean
  }>(),
  { pageSizeOptions: () => [10, 20, 50, 100], summary: true },
)
const page = defineModel<number>('page', { default: 1 })
const pageSize = defineModel<number>('pageSize', { default: 20 })
const { locale } = useTablerVue()
const safeTotal = computed(() =>
  Number.isFinite(props.total) && props.total >= 0
    ? Math.min(Number.MAX_SAFE_INTEGER, Math.floor(props.total))
    : 0,
)
const safeSize = computed(() =>
  Number.isInteger(pageSize.value) && pageSize.value >= 1 ? pageSize.value : 20,
)
const lastPage = computed(() => Math.max(1, Math.ceil(safeTotal.value / safeSize.value)))
const current = computed(() =>
  Number.isFinite(page.value) ? Math.min(lastPage.value, Math.max(1, Math.floor(page.value))) : 1,
)
watch(
  [() => page.value, lastPage, safeTotal],
  () => {
    if (safeTotal.value > 0 && page.value !== current.value) page.value = current.value
  },
  { immediate: true },
)
const items = computed(() => pageItems(current.value, lastPage.value))
const sizes = computed(() =>
  [
    ...new Set([
      ...props.pageSizeOptions.filter((size) => Number.isInteger(size) && size >= 1),
      safeSize.value,
    ]),
  ].sort((a, b) => a - b),
)
const summaryText = computed(() =>
  safeTotal.value === 0
    ? locale.value.noResults
    : format(locale.value.showing, {
        from: (current.value - 1) * safeSize.value + 1,
        to: Math.min(current.value * safeSize.value, safeTotal.value),
        total: safeTotal.value,
      }),
)
const root = ref<HTMLElement | null>(null)
async function stepPage(event: MouseEvent, nextPage: number) {
  const button = event.currentTarget
  page.value = nextPage
  await nextTick()
  if (button instanceof HTMLButtonElement && button.disabled)
    root.value?.querySelector<HTMLButtonElement>('button[aria-current="page"]')?.focus()
}
function changeSize(event: Event) {
  if (!(event.target instanceof HTMLSelectElement)) return
  pageSize.value = Number(event.target.value)
  page.value = 1
}
</script>

<template>
  <div ref="root" class="d-flex flex-wrap align-items-center gap-2">
    <p v-if="summary" class="m-0 text-secondary" aria-live="polite" aria-atomic="true">{{ summaryText }}</p>
    <select
      class="form-select form-select-sm w-auto"
      :aria-label="locale.rowsPerPage"
      :value="safeSize"
      @change="changeSize"
    >
      <option v-for="size in sizes" :key="size" :value="size" :selected="size === safeSize">
        {{ size }}
      </option>
    </select>
    <nav class="ms-auto" :aria-label="locale.pagination">
      <ul class="pagination m-0">
        <li class="page-item" :class="{ disabled: current === 1 }">
          <button
            type="button"
            class="page-link"
            :disabled="current === 1"
            @click="stepPage($event, current - 1)"
          >
            {{ locale.previous }}
          </button>
        </li>
        <li
          v-for="(n, index) in items"
          :key="n === 'gap' ? 'gap-' + index : n"
          class="page-item"
          :class="{ active: n === current, disabled: n === 'gap' }"
          :aria-hidden="n === 'gap' ? true : undefined"
        >
          <span v-if="n === 'gap'" class="page-link">…</span>
          <button
            v-else
            type="button"
            class="page-link"
            :aria-label="format(locale.pageLabel, { page: n })"
            :aria-current="n === current ? 'page' : undefined"
            @click="n !== current && (page = n)"
          >
            {{ n }}
          </button>
        </li>
        <li class="page-item" :class="{ disabled: current === lastPage }">
          <button
            type="button"
            class="page-link"
            :disabled="current === lastPage"
            @click="stepPage($event, current + 1)"
          >
            {{ locale.next }}
          </button>
        </li>
      </ul>
    </nav>
  </div>
</template>
