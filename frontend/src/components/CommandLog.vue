<script setup lang="ts">
import type { DeviceCommand } from '@/types'
import { timeAgo } from '@/utils/format'

defineProps<{ commands: DeviceCommand[] }>()
</script>

<template>
  <section class="card">
    <h3>Command log</h3>
    <table v-if="commands.length" class="table">
      <tbody>
        <tr v-for="c in commands.slice(0, 15)" :key="c.id">
          <td><code>{{ c.command }}</code></td>
          <td><span class="tag" :class="c.status">{{ c.status }}</span></td>
          <td class="muted right">{{ timeAgo(c.createdAt) }}</td>
        </tr>
      </tbody>
    </table>
    <p v-else class="muted small">No commands sent yet.</p>
  </section>
</template>
