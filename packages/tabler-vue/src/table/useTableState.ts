import { ref, watch, type Ref } from 'vue'
import type { FilterClause, TableSort } from './types.js'

export interface UseTableStateOptions {
  page?: number
  pageSize?: number
  sort?: TableSort | null
  filters?: readonly FilterClause[]
}
export interface TableState {
  page: Ref<number>
  pageSize: Ref<number>
  sort: Ref<TableSort | null>
  filters: Ref<FilterClause[]>
}

/** Call in setup() so the reset watcher belongs to the component's scope. */
export function useTableState(options: UseTableStateOptions = {}): TableState {
  const initialPage = options.page
  const page = ref(
    initialPage !== undefined && Number.isInteger(initialPage) && initialPage >= 1 ? initialPage : 1,
  )
  const size = options.pageSize
  const pageSize = ref(size !== undefined && Number.isInteger(size) && size >= 1 ? size : 20)
  const sort = ref<TableSort | null>(options.sort ? { ...options.sort } : null)
  const filters = ref<FilterClause[]>(options.filters?.map((clause) => ({ ...clause })) ?? [])
  watch(
    [sort, filters, pageSize],
    () => {
      page.value = 1
    },
    { deep: true, flush: 'sync' },
  )
  return { page, pageSize, sort, filters }
}
