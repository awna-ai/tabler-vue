<script setup lang="ts">
import { TButton, TPage, TPageHeader } from 'tabler-vue'

defineOptions({ name: 'PageExample' })
</script>

<template>
  <TPage>
    <template #navbar>
      <header class="navbar navbar-expand-md">
        <div class="container-xl"><a class="navbar-brand" href="#">Acme</a></div>
      </header>
    </template>
    <template #header>
      <TPageHeader title="Invoices" :level="1">
        <template #actions><TButton color="primary">Create invoice</TButton></template>
      </TPageHeader>
    </template>
    <div class="card">
      <div class="card-body">Open invoices</div>
    </div>
    <template #footer>
      <nav aria-label="Footer">
        <ul class="list-inline list-inline-dots mb-0">
          <li class="list-inline-item"><a class="link-secondary" href="#">Help</a></li>
        </ul>
      </nav>
    </template>
  </TPage>
</template>
