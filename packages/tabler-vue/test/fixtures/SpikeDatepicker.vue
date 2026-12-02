<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { loadDatepicker } from '../../src/widgets/datepicker'
import {
  useTablerWidget,
  type TablerWidget,
  type TablerWidgetClass,
} from '../../src/widgets/use-tabler-widget'

const props = withDefaults(
  defineProps<{
    config?: Record<string, unknown>
    load?: () => Promise<
      TablerWidgetClass<TablerWidget & { getSelectedDates(): string[] }, Record<string, unknown>>
    >
  }>(),
  {
    config: () => ({}),
    load: loadDatepicker,
  },
)
const emit = defineEmits<{ change: [dates: string[]] }>()
const id = useId()
const input = ref<HTMLInputElement | null>(null)
const { instance, error } = useTablerWidget(props.load, input, () => props.config)

function change(event: Event) {
  if (
    'dates' in event &&
    Array.isArray(event.dates) &&
    event.dates.every((date: unknown) => typeof date === 'string')
  ) {
    emit('change', event.dates)
  }
}

onMounted(() => input.value?.addEventListener('change.bs.datepicker', change))
onBeforeUnmount(() => input.value?.removeEventListener('change.bs.datepicker', change))
defineExpose({ instance, error })
</script>

<template>
  <div>
    <label class="form-label" :for="id">Date</label>
    <input :id="id" ref="input" type="text" class="form-control" autocomplete="off" />
  </div>
</template>
