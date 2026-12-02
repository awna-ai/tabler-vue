<script setup lang="ts">
import { ref } from 'vue'
import { TAvatar, TFormField, TImageCheck, type TImageCheckOption } from 'tabler-vue'

const layout = ref<string>()
const people = ref<readonly string[]>([])
const layouts: TImageCheckOption[] = [
  { value: 'grid', label: 'Grid' },
  { value: 'list', label: 'List' },
  { value: 'board', label: 'Board', disabled: true },
]
const team: TImageCheckOption[] = [
  { value: 'ada', label: 'Ada Lovelace' },
  { value: 'alan', label: 'Alan Turing' },
]
</script>

<template>
  <TFormField feedback="Pick a layout." :invalid="!layout" required>
    <TImageCheck v-model="layout" label="Layout" :options="layouts" :columns="3" captions>
      <template #image="{ option }">
        <TAvatar :initials="option.label.slice(0, 2)" size="xl" />
      </template>
    </TImageCheck>
  </TFormField>
  <TImageCheck v-model="people" label="Reviewers" :options="team" multiple>
    <template #image="{ option }">
      <TAvatar :initials="option.label.slice(0, 2)" size="xl" />
    </template>
  </TImageCheck>
</template>
