<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useChamberStore } from '@/stores/chamber'
import { chamberApi } from '@/api/chamber'
import { errorMessage } from '@/api/client'
import { timeAgo } from '@/utils/format'
import AppNav from '@/components/AppNav.vue'

const store = useChamberStore()
const name = ref('')
const newKey = ref<{ name: string; key: string } | null>(null)
const error = ref('')

onMounted(() => store.refreshDevices())

async function create() {
  error.value = ''
  try {
    const res = await chamberApi.createDevice(name.value)
    newKey.value = { name: res.device.name, key: res.deviceKey }
    name.value = ''
    await store.refreshDevices()
  } catch (e) {
    error.value = errorMessage(e)
  }
}

async function remove(id: number, deviceName: string) {
  if (!confirm(`Delete "${deviceName}" and all its readings?`)) return
  await chamberApi.deleteDevice(id)
  if (store.selectedId === id) store.selectedId = null
  await store.refreshDevices()
}
</script>

<template>
  <header class="head">
    <h1>Devices</h1>
  </header>

  <div class="card">
    <h3>Register a chamber</h3>
    <form class="inline-form" @submit.prevent="create">
      <input v-model="name" placeholder="e.g. Oyster chamber A" required maxlength="64" />
      <button class="primary">Create</button>
    </form>
    <p v-if="error" class="text-bad small">{{ error }}</p>

    <div v-if="newKey" class="banner ok">
      <strong>{{ newKey.name }}</strong> created. Copy this key into the firmware's
      <code>DEVICE_KEY</code> now. It won't be shown again:
      <pre>{{ newKey.key }}</pre>
    </div>
  </div>

  <div class="card">
    <table class="table">
      <thead><tr><th>Name</th><th>Status</th><th>Last seen</th><th></th></tr></thead>
      <tbody>
        <tr v-for="d in store.devices" :key="d.id">
          <td>{{ d.name }}</td>
          <td><span class="tag" :class="d.isOnline ? 'sent' : 'expired'">{{ d.isOnline ? 'online' : 'offline' }}</span></td>
          <td class="muted">{{ timeAgo(d.lastSeenAt) }}</td>
          <td class="right"><button class="small" @click="remove(d.id, d.name)">Delete</button></td>
        </tr>
        <tr v-if="!store.devices.length"><td colspan="4" class="muted">No devices registered.</td></tr>
      </tbody>
    </table>
  </div>
  <AppNav />
</template>
