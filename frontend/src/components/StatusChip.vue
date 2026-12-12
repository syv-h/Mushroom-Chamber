<script setup lang="ts">
defineProps<{ label: string; on: boolean | null; onText?: string; offText?: string; danger?: boolean }>()
</script>

<template>
  <span class="chip" :class="on === null ? 'unknown' : on ? (danger ? 'bad' : 'on') : 'off'">
    <span class="dot" />{{ label }}: {{ on === null ? '—' : on ? (onText ?? 'ON') : (offText ?? 'OFF') }}
  </span>
</template>
