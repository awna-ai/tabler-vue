/** How a sortable list looks: bare children, or Tabler's list group. */
export type SortableVariant = 'plain' | 'list-group'

export const sortableListClasses = {
  plain: '',
  'list-group': 'list-group',
} as const satisfies Record<SortableVariant, string>

export const sortableItemClasses = {
  plain: '',
  'list-group': 'list-group-item',
} as const satisfies Record<SortableVariant, string>
