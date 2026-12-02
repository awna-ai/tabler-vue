<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useTablerVue } from '../config/inject.js'
import { opsFor, opLabel } from '../table/filters.js'
import type { FilterClause, FilterField, FilterOp } from '../table/types.js'

const props = defineProps<{ fields: readonly FilterField[]; clause?: FilterClause }>()
const emit = defineEmits<{ apply: [clause: FilterClause] }>()
const { locale } = useTablerVue()
const id = useId()
const fieldKey = ref(props.clause?.field ?? props.fields[0]?.key ?? '')
const field = computed(() => props.fields.find((candidate) => candidate.key === fieldKey.value))
const ops = computed(() => (field.value ? opsFor(field.value.type) : []))
const op = ref<FilterOp>(
  props.clause && ops.value.includes(props.clause.op) ? props.clause.op : (ops.value[0] ?? 'contains'),
)
const value = ref<string | number>(props.clause?.value ?? '')
const value2 = ref<string | number>(props.clause?.value2 ?? '')
watch(fieldKey, () => {
  op.value = ops.value[0] ?? 'contains'
  value.value = ''
  value2.value = ''
})
watch(op, (next) => {
  if (next !== 'between') value2.value = ''
})
function validValue(input: string | number): boolean {
  switch (field.value?.type) {
    case 'presence':
      return true
    case 'text':
      return String(input).trim().length > 0
    case 'number':
      return String(input).trim() !== '' && Number.isFinite(Number(input))
    case 'date':
      return /^\d{4}-\d{2}-\d{2}$/.test(String(input))
    case 'enum':
      return field.value.options?.some((option) => option.value === input) ?? false
    default:
      return false
  }
}
const valid = computed(() => {
  if (!field.value || !validValue(value.value)) return false
  if (op.value !== 'between') return true
  if (!validValue(value2.value)) return false
  return field.value.type === 'number'
    ? Number(value.value) <= Number(value2.value)
    : String(value.value) <= String(value2.value)
})
const inputType = computed(() =>
  field.value?.type === 'number' ? 'number' : field.value?.type === 'date' ? 'date' : 'text',
)
function apply() {
  if (!valid.value || !field.value) return
  const clause: FilterClause = { field: field.value.key, op: op.value }
  if (field.value.type !== 'presence') {
    clause.value =
      field.value.type === 'number'
        ? Number(value.value)
        : field.value.type === 'text'
          ? String(value.value).trim()
          : String(value.value)
    if (op.value === 'between')
      clause.value2 = field.value.type === 'number' ? Number(value2.value) : String(value2.value)
  }
  emit('apply', clause)
}
</script>

<template>
  <form class="d-flex flex-column gap-2" @submit.prevent="apply">
    <template v-if="!clause">
      <label :for="id + '-field'" class="form-label mb-0">{{ locale.filterField }}</label>
      <select :id="id + '-field'" v-model="fieldKey" class="form-select form-select-sm">
        <option v-for="candidate in fields" :key="candidate.key" :value="candidate.key">
          {{ candidate.label }}
        </option>
      </select>
    </template>
    <p v-else class="m-0 fw-medium">{{ field?.label }}</p>
    <template v-if="field">
      <label :for="id + '-op'" class="form-label mb-0">{{ locale.filterCondition }}</label>
      <select :id="id + '-op'" v-model="op" class="form-select form-select-sm">
        <option v-for="condition in ops" :key="condition" :value="condition">
          {{ opLabel(field.type, condition, locale) }}
        </option>
      </select>
    </template>
    <template v-if="field && field.type !== 'presence'">
      <label :for="id + '-value'" class="form-label mb-0">{{ locale.filterValue }}</label>
      <select
        v-if="field.type === 'enum'"
        :id="id + '-value'"
        :key="`${field.key}-${inputType}`"
        v-model="value"
        class="form-select form-select-sm"
      >
        <option value=""></option>
        <option v-for="option in field.options" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
      </select>
      <input
        v-else
        :id="id + '-value'"
        :key="`${field.key}-${inputType}`"
        v-model="value"
        :type="inputType"
        class="form-control form-control-sm"
        :step="field.type === 'number' ? 'any' : undefined"
      />
      <template v-if="op === 'between'">
        <label :for="id + '-value2'" class="form-label mb-0">{{ locale.filterAnd }}</label>
        <input
          :id="id + '-value2'"
          :key="`${field.key}-${inputType}-2`"
          v-model="value2"
          :type="inputType"
          class="form-control form-control-sm"
          :step="field.type === 'number' ? 'any' : undefined"
        />
      </template>
    </template>
    <button type="submit" class="btn btn-primary btn-sm" :disabled="!valid">{{ locale.applyFilter }}</button>
  </form>
</template>
