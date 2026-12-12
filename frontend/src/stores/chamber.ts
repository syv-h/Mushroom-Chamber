import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { chamberApi } from '@/api/chamber'
import { errorMessage } from '@/api/client'
import { clockCommand } from '@/utils/format'
import type { ChamberConfig, ControlMode, Device, DeviceCommand, Reading } from '@/types'

const POLL_MS = Number(import.meta.env.VITE_POLL_INTERVAL_MS ?? 2000)

/** What the user pressed but the chamber hasn't confirmed yet. */
interface Pending {
  key: 'mode' | 'fan' | 'pump'
  value: ControlMode | boolean
  commandId: number
}

export const useChamberStore = defineStore('chamber', () => {
  const config = ref<ChamberConfig | null>(null)
  const devices = ref<Device[]>([])
  const selectedId = ref<number | null>(null)
  const commands = ref<DeviceCommand[]>([])
  const history = ref<Reading[]>([])
  const historyHours = ref(6)
  const lastError = ref<string | null>(null)
  const pending = ref<Pending | null>(null)
  const commandError = ref<string | null>(null)
  let clockSynced = false

  let timer: ReturnType<typeof setInterval> | null = null

  const selected = computed(() => devices.value.find((d) => d.id === selectedId.value) ?? null)
  const latest = computed(() => selected.value?.latest ?? null)
  const online = computed(() => selected.value?.isOnline ?? false)

  /** Reported state, with the user's unconfirmed press shown on top. */
  const mode = computed<ControlMode>(() =>
    pending.value?.key === 'mode' ? (pending.value.value as ControlMode) : (latest.value?.mode ?? 'off')
  )
  const fanOn = computed(() => latest.value?.fanOn ?? false)
  const pumpOn = computed(() => latest.value?.pumpOn ?? false)

  async function init() {
    config.value ??= await chamberApi.config()
    await refreshDevices()
    // Prefer a chamber that is online (the real ESP32 or the demo chamber)
    if (selectedId.value === null && devices.value.length) {
      selectedId.value = (devices.value.find((d) => d.isOnline) ?? devices.value[0]).id
    }
    await refreshCommands()
  }

  async function refreshDevices() {
    devices.value = await chamberApi.devices()
  }

  async function refreshHistory() {
    if (!selectedId.value) return
    history.value = await chamberApi.history(selectedId.value, historyHours.value)
  }

  async function refreshCommands() {
    if (!selectedId.value) return
    commands.value = await chamberApi.commands(selectedId.value)
  }

  /**
   * Clear the pending press once its command was delivered AND a reading
   * taken after delivery has arrived (that reading reflects the result).
   */
  function resolvePending() {
    const p = pending.value
    if (!p) return
    const cmd = commands.value.find((c) => c.id === p.commandId)
    if (!cmd) return
    if (cmd.status === 'expired') {
      pending.value = null
      commandError.value = "The chamber didn't pick up the command. Is it online?"
      return
    }
    if (cmd.status === 'sent' && cmd.sentAt && latest.value) {
      if (new Date(latest.value.createdAt) > new Date(cmd.sentAt)) pending.value = null
    }
  }

  /** The firmware's day/night clock resets on reboot; set it from the browser. */
  async function autoSyncClock() {
    if (clockSynced || !online.value || !latest.value || latest.value.isDay !== null) return
    clockSynced = true
    await chamberApi.sendCommand(selectedId.value!, clockCommand())
  }

  async function tick() {
    try {
      await Promise.all([refreshDevices(), refreshCommands()])
      const r = latest.value
      const last = history.value[history.value.length - 1]
      if (r && history.value.length && (!last || r.id > last.id)) history.value = [...history.value, r]
      resolvePending()
      await autoSyncClock()
      lastError.value = null
    } catch {
      lastError.value = 'Connection to server lost'
    }
  }

  function startPolling() {
    stopPolling()
    tick()
    timer = setInterval(tick, POLL_MS)
  }
  function stopPolling() {
    if (timer) clearInterval(timer)
    timer = null
  }

  async function selectDevice(id: number) {
    selectedId.value = id
    pending.value = null
    await Promise.all([refreshCommands(), history.value.length ? refreshHistory() : null])
  }

  async function setHistoryHours(hours: number) {
    historyHours.value = hours
    await refreshHistory()
  }

  /** Queue a raw firmware command (used by the settings page). */
  async function send(command: string) {
    if (!selectedId.value) return
    await chamberApi.sendCommand(selectedId.value, command)
    await refreshCommands()
  }

  /** Queue a control press and show it optimistically until confirmed. */
  async function press(key: Pending['key'], value: ControlMode | boolean) {
    if (!selectedId.value || pending.value) return
    commandError.value = null
    const command =
      key === 'mode' ? `mode ${value}` : `${key} ${value ? 'on' : 'off'}`
    try {
      const cmd = await chamberApi.sendCommand(selectedId.value, command)
      pending.value = { key, value, commandId: cmd.id }
      await refreshCommands()
    } catch (e) {
      commandError.value = errorMessage(e)
    }
  }

  return {
    config, devices, selectedId, selected, latest, online, commands, history, historyHours,
    lastError, pending, commandError, mode, fanOn, pumpOn,
    init, refreshDevices, refreshHistory, startPolling, stopPolling, selectDevice, setHistoryHours,
    send, press,
  }
})
