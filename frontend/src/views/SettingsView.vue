<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { useChamberStore } from '@/stores/chamber'
import ControlPanel from '@/components/ControlPanel.vue'
import CommandLog from '@/components/CommandLog.vue'
import AppNav from '@/components/AppNav.vue'

const store = useChamberStore()
onMounted(async () => {
  await store.init()
  store.startPolling()
})
onUnmounted(() => store.stopPolling())
</script>

<template>
  <header class="head">
    <h1>Settings</h1>
    <p class="sub">{{ store.selected?.name }}</p>
  </header>
  <ControlPanel />
  <CommandLog :commands="store.commands" />
  <AppNav />
</template>
