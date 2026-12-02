export interface TableSort {
  key: string
  dir: 'asc' | 'desc'
}
export type FilterFieldType = 'text' | 'number' | 'date' | 'enum' | 'presence'
export interface FilterOption {
  value: string
  label: string
}
export interface FilterField {
  key: string
  label: string
  type: FilterFieldType
  options?: readonly FilterOption[]
}
export type FilterOp = 'contains' | 'eq' | 'neq' | 'gt' | 'lt' | 'between' | 'present' | 'absent'
export interface FilterClause {
  field: string
  op: FilterOp
  value?: string | number
  value2?: string | number
}
