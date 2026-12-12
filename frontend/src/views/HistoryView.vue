<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useChamberStore } from '@/stores/chamber'
import HistoryChart from '@/components/HistoryChart.vue'
import AppNav from '@/components/AppNav.vue'
import type { MetricKey } from '@/types'

const store = useChamberStore()
const metric = ref<MetricKey>('humidity')

onMounted(async () => {
  await store.init()
  await store.refreshHistory()
  store.startPolling()
})
onUnmounted(() => store.stopPolling())

const charts = computed(() => {
  const c = store.config
  return {
    temperature: { label: 'Temp °C', color: '#ef4444',
      thresholds: c ? [{ label: 'Fan on', value: c.temperature.day.fanOn }, { label: 'Fan off', value: c.temperature.day.fanOff }] : [] },
    humidity: { label: 'RH %', color: '#3b82f6',
      thresholds: c ? [{ label: 'Pump on', value: c.humidity.pumpOn }, { label: 'Pump off', value: c.humidity.pumpOff }] : [] },
    co2: { label: 'CO2 ppm', color: '#8b5cf6',
      thresholds: c ? [{ label: 'Fan on', value: c.co2.fanOn }, { label: 'Fan off', value: c.co2.fanOff }] : [] },
    waterLevel: { label: 'Water %', color: '#06b6d4',
      thresholds: c ? [{ label: 'Pump lock', value: c.water.minPercent }] : [] },
  } satisfies Record<MetricKey, { label: string; color: string; thresholds: { label: string; value: number }[] }>
})

const ranges = [
  { hours: 1, label: '1h' },
  { hours: 6, label: '6h' },
  { hours: 24, label: '24h' },
  { hours: 168, label: '7d' },
]
</script>

<template>
  <header class="head">
    <h1>History</h1>
    <p class="sub">{{ store.selected?.name }}</p>
  </header>

  <section class="card">
    <div class="tabs">
      <button v-for="(c, key) in charts" :key="key" class="tab" :class="{ active: metric === key }" @click="metric = key">
        {{ c.label }}
      </button>
    </div>
    <div class="tabs">
      <button v-for="rg in ranges" :key="rg.hours" class="tab" :class="{ active: store.historyHours === rg.hours }"
        @click="store.setHistoryHours(rg.hours)">{{ rg.label }}</button>
    </div>
    <HistoryChart :readings="store.history" :metric="metric" v-bind="charts[metric]" />
  </section>

  <AppNav />
</template>
