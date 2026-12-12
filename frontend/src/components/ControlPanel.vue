<script setup lang="ts">
import { ref } from 'vue'
import { useChamberStore } from '@/stores/chamber'
import { errorMessage } from '@/api/client'
import { clockCommand } from '@/utils/format'

/**
 * Maintenance commands. Each one is a firmware serial command, picked up
 * by the ESP32 on its next sync (about 2 s).
 */
const store = useChamberStore()
const busy = ref(false)
const message = ref<{ text: string; error?: boolean } | null>(null)
const refValue = ref<Record<'t' | 'h' | 'd', string>>({ t: '', h: '', d: '' })

async function send(command: string, confirmText?: string) {
  if (confirmText && !confirm(confirmText)) return
  busy.value = true
  try {
    await store.send(command)
    message.value = { text: `Sent "${command}".` }
  } catch (e) {
    message.value = { text: errorMessage(e), error: true }
  } finally {
    busy.value = false
  }
}

function sendReference(type: 't' | 'h' | 'd') {
  const v = refValue.value[type].trim()
  if (v) send(`${type} ${v}`)
}
</script>

<template>
  <section class="card controls">
    <h3>Day/night clock</h3>
    <p class="muted small">Set automatically when the dashboard opens. Use this if the chamber shows the wrong period.</p>
    <div class="pair">
      <button :disabled="busy" @click="send(clockCommand())">Sync clock ({{ clockCommand().slice(5) }})</button>
    </div>

    <h3>Water tank calibration</h3>
    <p class="muted small">Switches the chamber to OFF. Stand by the chamber with the tank in the right state.</p>
    <div class="pair three">
      <button :disabled="busy" @click="send('empty', 'Tank is EMPTY right now?')">Save EMPTY</button>
      <button :disabled="busy" @click="send('full', 'Tank is FULL right now?')">Save FULL</button>
      <button :disabled="busy" @click="send('resetwater', 'Clear water calibration?')">Reset</button>
    </div>

    <h3>Sensor offsets</h3>
    <div class="ref-row" v-for="item in [
      { key: 't', label: 'Reference temp (°C)' },
      { key: 'h', label: 'Reference RH (%)' },
      { key: 'd', label: 'Reference distance (cm)' },
    ] as const" :key="item.key">
      <label>{{ item.label }}</label>
      <input v-model="refValue[item.key]" type="number" step="0.1" />
      <button :disabled="busy" @click="sendReference(item.key)">Apply</button>
    </div>

    <p v-if="message" class="small" :class="message.error ? 'error' : 'muted'">{{ message.text }}</p>
  </section>
</template>
