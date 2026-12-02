<script setup lang="ts">
import { TSteps, TStep, TProgressSteps } from 'tabler-vue'
</script>

<template>
  <TSteps counter label="Checkout" color="blue">
    <TStep>Account</TStep>
    <TStep active>Payment</TStep>
    <TStep>Complete</TStep>
  </TSteps>
  <TProgressSteps :total="4" :value="2" />
</template>
