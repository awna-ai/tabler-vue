import type { TablerLocale } from '../config/locale.js'
import type { FilterClause, FilterField, FilterFieldType, FilterOp } from './types.js'

const filterOps: Record<FilterFieldType, readonly FilterOp[]> = {
  text: ['contains', 'eq', 'neq'],
  number: ['eq', 'neq', 'gt', 'lt', 'between'],
  date: ['eq', 'gt', 'lt', 'between'],
  enum: ['eq', 'neq'],
  presence: ['present', 'absent'],
}

export function opsFor(type: string): readonly FilterOp[] {
  return Object.hasOwn(filterOps, type) ? filterOps[type as FilterFieldType] : []
}

export function opLabel(type: FilterFieldType, op: FilterOp, locale: Readonly<TablerLocale>): string {
  switch (op) {
    case 'contains':
      return locale.filterOpContains
    case 'eq':
      return locale.filterOpEq
    case 'neq':
      return locale.filterOpNeq
    case 'gt':
      return type === 'date' ? locale.filterOpAfter : locale.filterOpGt
    case 'lt':
      return type === 'date' ? locale.filterOpBefore : locale.filterOpLt
    case 'between':
      return locale.filterOpBetween
    case 'present':
      return locale.filterOpPresent
    case 'absent':
      return locale.filterOpAbsent
    default:
      return op
  }
}

export function clauseText(field: FilterField, clause: FilterClause, locale: Readonly<TablerLocale>): string {
  const label = `${field.label} ${opLabel(field.type, clause.op, locale)}`
  if (clause.op === 'present' || clause.op === 'absent') return label
  if (clause.op === 'between')
    return `${label} ${String(clause.value ?? '')} ${locale.filterAnd} ${String(clause.value2 ?? '')}`.trimEnd()
  const value =
    field.type === 'enum'
      ? (field.options?.find((option) => option.value === clause.value)?.label ?? clause.value)
      : clause.value
  return `${label} ${String(value ?? '')}`.trimEnd()
}

export function pageItems(page: number, lastPage: number): (number | 'gap')[] {
  const pages = new Set([1, lastPage])
  for (let offset = -2; offset <= 2; offset++) {
    const n = page + offset
    if (n >= 1 && n <= lastPage) pages.add(n)
  }
  const result: (number | 'gap')[] = []
  let previous = 0
  for (const n of [...pages].sort((a, b) => a - b)) {
    if (previous && n - previous === 2) result.push(previous + 1)
    else if (previous && n - previous > 2) result.push('gap')
    result.push(n)
    previous = n
  }
  return result
}
