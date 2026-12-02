export interface TableColumn {
  key: string
  label: string
  sortable?: boolean
  align?: 'start' | 'end'
  width?: number
  hideLabel?: boolean
}
