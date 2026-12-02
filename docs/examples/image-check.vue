<script setup lang="ts">
import { ref } from 'vue'
import { TAvatar, TFormField, TImageCheck, type TImageCheckOption } from 'tabler-vue'

const layout = ref<string>()
const people = ref<readonly string[]>([])
function layoutImage(bars: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><rect width="160" height="100" rx="8" fill="#e5e7eb"/><g fill="#9ca3af">${bars}</g></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
function initialsImage(initials: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#4263eb"/><text x="32" y="39" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#fff">${initials}</text></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

const layouts: TImageCheckOption[] = [
  {
    value: 'grid',
    label: 'Grid',
    src: layoutImage('<path d="M12 12h62v32H12zM86 12h62v32H86zM12 56h62v32H12zM86 56h62v32H86z"/>'),
  },
  {
    value: 'list',
    label: 'List',
    src: layoutImage('<path d="M12 12h136v16H12zM12 42h136v16H12zM12 72h136v16H12z"/>'),
  },
  {
    value: 'board',
    label: 'Board',
    src: layoutImage('<path d="M12 12h38v76H12zM61 12h38v50H61zM110 12h38v64h-38z"/>'),
    disabled: true,
  },
]
const team: TImageCheckOption[] = [
  { value: 'ada', label: 'Ada Lovelace', src: initialsImage('AL') },
  { value: 'alan', label: 'Alan Turing' },
]
</script>

<template>
  <TFormField feedback="Pick a layout." :invalid="!layout" required>
    <TImageCheck v-model="layout" label="Layout" :options="layouts" :columns="3" captions />
  </TFormField>
  <TImageCheck v-model="people" label="Reviewers" :options="team" multiple>
    <template #image="{ option }">
      <TAvatar :src="option.src" :initials="option.label.slice(0, 2)" size="xl" />
    </template>
  </TImageCheck>
</template>
