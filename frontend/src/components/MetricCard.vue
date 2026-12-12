<script setup lang="ts">
/**
 * One live value (temperature, RH, CO2, water). `tone` comes from the
 * parent comparing the value against the firmware thresholds.
 */
defineProps<{
  label: string
  value: string
  unit: string
  hint?: string
  tone?: 'ok' | 'warn' | 'bad' | 'idle'
}>()
</script>

<template>
  <div class="card metric" :class="tone ?? 'idle'">
    <div class="metric-label">{{ label }}</div>
    <div class="metric-value">
      {{ value }}<span class="metric-unit">{{ unit }}</span>
    </div>
    <div v-if="hint" class="metric-hint">{{ hint }}</div>
  </div>
</template>
