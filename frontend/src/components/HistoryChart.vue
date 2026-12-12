<script setup lang="ts">
import { computed } from 'vue'
import { Line } from 'vue-chartjs'
import {
  Chart as ChartJS, LineElement, PointElement, LinearScale, TimeSeriesScale, CategoryScale,
  Tooltip, Legend, Filler,
} from 'chart.js'
import type { MetricKey, Reading } from '@/types'

ChartJS.register(LineElement, PointElement, LinearScale, TimeSeriesScale, CategoryScale, Tooltip, Legend, Filler)

const props = defineProps<{
  readings: Reading[]
  metric: MetricKey
  label: string
  color: string
  /** Horizontal threshold lines, e.g. pump on/off levels. */
  thresholds?: { label: string; value: number }[]
}>()

const labels = computed(() =>
  props.readings.map((r) =>
    new Date(r.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  )
)

const data = computed(() => ({
  labels: labels.value,
  datasets: [
    {
      label: props.label,
      data: props.readings.map((r) => r[props.metric]),
      borderColor: props.color,
      backgroundColor: props.color + '22',
      fill: true,
      pointRadius: 0,
      borderWidth: 2,
      tension: 0.25,
      spanGaps: false,
    },
    ...(props.thresholds ?? []).map((t) => ({
      label: t.label,
      data: props.readings.map(() => t.value),
      borderColor: '#9ca3af',
      borderDash: [6, 4],
      borderWidth: 1,
      pointRadius: 0,
      fill: false,
    })),
  ],
}))

const options = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false as const,
  interaction: { mode: 'index' as const, intersect: false },
  scales: { x: { ticks: { maxTicksLimit: 8 } } },
  plugins: { legend: { position: 'bottom' as const, labels: { boxWidth: 12 } } },
}
</script>

<template>
  <div class="chart-box">
    <Line v-if="readings.length" :data="data" :options="options" />
    <p v-else class="muted empty">No readings in this time range.</p>
  </div>
</template>
