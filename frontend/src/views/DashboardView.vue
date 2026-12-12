<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useChamberStore } from '@/stores/chamber'
import AppNav from '@/components/AppNav.vue'
import { fmt, timeAgo } from '@/utils/format'
import type { ControlMode } from '@/types'

const store = useChamberStore()
const loading = ref(true)

onMounted(async () => {
  try {
    await store.init()
  } finally {
    loading.value = false
  }
  store.startPolling()
})
onUnmounted(() => store.stopPolling())

const r = computed(() => store.latest)
const cfg = computed(() => store.config)
const p = computed(() => store.pending)

const manual = computed(() => store.mode === 'manual')
/** Buttons work only when the chamber is online and nothing is in flight. */
const canPress = computed(() => store.online && !p.value)

const modes: { value: ControlMode; label: string }[] = [
  { value: 'off', label: 'OFF' },
  { value: 'auto', label: 'AUTO' },
  { value: 'manual', label: 'MANUAL' },
]

function statusText(key: 'fan' | 'pump', on: boolean) {
  if (p.value?.key === key) return p.value.value ? 'Starting…' : 'Stopping…'
  return on ? 'RUNNING' : 'Stopped'
}

const waterLow = computed(
  () => r.value?.waterLevel != null && cfg.value != null && r.value.waterLevel < cfg.value.water.minPercent
)
</script>

<template>
  <p v-if="loading" class="muted">Loading…</p>

  <div v-else-if="!store.devices.length" class="card">
    <h2>No chambers yet</h2>
    <p>Register your ESP32 on the <RouterLink to="/devices">Devices</RouterLink> page.</p>
  </div>

  <template v-else>
    <header class="head">
      <h1>Mushroom Chamber</h1>
      <select
        v-if="store.devices.length > 1"
        class="device-select"
        :value="store.selectedId ?? undefined"
        @change="store.selectDevice(Number(($event.target as HTMLSelectElement).value))"
      >
        <option v-for="d in store.devices" :key="d.id" :value="d.id">{{ d.name }}</option>
      </select>
      <p class="sub" :class="{ bad: !store.online || store.lastError }">
        <template v-if="store.lastError">{{ store.lastError }}</template>
        <template v-else-if="store.online">Connected</template>
        <template v-else>Offline · last seen {{ timeAgo(store.selected?.lastSeenAt ?? null) }}</template>
      </p>
    </header>

    <section class="metrics">
      <div class="card metric">
        <div class="label">Temperature</div>
        <div class="value">{{ fmt(r?.temperature) }}<span class="unit">°C</span></div>
      </div>
      <div class="card metric">
        <div class="label">Humidity</div>
        <div class="value">{{ fmt(r?.humidity) }}<span class="unit">%</span></div>
      </div>
      <div class="card metric">
        <div class="label">CO2</div>
        <div class="value">{{ fmt(r?.co2, 0) }}<span class="unit">ppm</span></div>
      </div>
      <div class="card metric">
        <div class="label">Water level</div>
        <div class="value">{{ fmt(r?.waterLevel, 0) }}<span class="unit">%</span></div>
        <div class="bar" :class="{ low: waterLow }">
          <div class="fill" :style="{ width: `${Math.max(0, Math.min(100, r?.waterLevel ?? 0))}%` }" />
        </div>
      </div>
    </section>

    <section class="card controls">
      <h3>Mode</h3>
      <div class="segmented">
        <button
          v-for="m in modes"
          :key="m.value"
          :class="{ active: store.mode === m.value }"
          :disabled="!canPress || store.mode === m.value || (m.value === 'auto' && r?.temperature == null)"
          @click="store.press('mode', m.value)"
        >
          {{ m.label }}
        </button>
      </div>

      <div class="row-head">
        <h3>Fan</h3>
        <span class="state" :class="{ running: store.fanOn }">{{ statusText('fan', store.fanOn) }}</span>
      </div>
      <div class="pair">
        <button :disabled="!canPress || !manual || store.fanOn" @click="store.press('fan', true)">Fan ON</button>
        <button :disabled="!canPress || !manual || !store.fanOn" @click="store.press('fan', false)">Fan OFF</button>
      </div>

      <div class="row-head">
        <h3>Water pump</h3>
        <span class="state" :class="{ running: store.pumpOn }">{{ statusText('pump', store.pumpOn) }}</span>
      </div>
      <div class="pair">
        <button
          :disabled="!canPress || !manual || store.pumpOn || !r?.waterSafe"
          :title="r && !r.waterSafe ? 'Water too low' : ''"
          @click="store.press('pump', true)"
        >
          Pump ON
        </button>
        <button :disabled="!canPress || !manual || !store.pumpOn" @click="store.press('pump', false)">Pump OFF</button>
      </div>

      <p v-if="store.commandError" class="error">{{ store.commandError }}</p>
      <p v-else-if="manual && r && !r.waterSafe" class="error">Pump locked: water below {{ cfg?.water.minPercent }}%.</p>
    </section>

    <p class="footnote">
      Pump stops by itself after {{ cfg?.manual.pumpMaxSeconds ?? 5 }} s. Manual mode ends after
      {{ cfg?.manual.timeoutMinutes ?? 10 }} minutes without a press.
    </p>

    <AppNav />
  </template>
</template>
