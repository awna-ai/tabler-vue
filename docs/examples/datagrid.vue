<script setup lang="ts">
import { TBadge, TDatagrid, TDatagridItem } from 'tabler-vue'

defineOptions({ name: 'DatagridExample' })
</script>

<template>
  <TDatagrid>
    <TDatagridItem title="Registrar">Third party</TDatagridItem>
    <TDatagridItem title="Port number">3306</TDatagridItem>
    <TDatagridItem title="Status">
      <TBadge color="green" variant="light">Active</TBadge>
    </TDatagridItem>
    <TDatagridItem>
      <template #title>Expiration date</template>
      2026-12-31
    </TDatagridItem>
  </TDatagrid>
</template>
