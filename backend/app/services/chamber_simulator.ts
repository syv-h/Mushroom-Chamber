import Device from '#models/device'
import Reading from '#models/reading'
import chamberConfig from '#config/chamber'
import logger from '@adonisjs/core/services/logger'
import { DateTime } from 'luxon'
import { ingestTelemetry } from '#services/telemetry_service'

/**
 * DEMO CHAMBER - a fake ESP32 that lives inside the backend.
 *
 * It behaves like the real firmware: OFF / AUTO / MANUAL modes, fan and pump
 * commands, 5 s manual pump cap, water lock below 30 %, 10 min manual
 * timeout. Readings drift realistically (humidity drops, pump raises it,
 * CO2 builds up, fan clears it). Lets you see and test the dashboard
 * without hardware.
 *
 * Enabled in development by default. Turn off with CHAMBER_SIMULATOR=false.
 */

export const DEMO_DEVICE_KEY = 'demo-chamber-simulator'
const DEMO_NAME = 'Demo Chamber (simulated)'
const TICK_MS = 2000

type Mode = 'off' | 'auto' | 'manual'

const s = {
  mode: 'auto' as Mode,
  modeBeforeManual: 'auto' as Mode,
  temperature: 27.2,
  humidity: 87,
  co2: 760,
  water: 72,
  fanOn: false,
  pumpOn: false,
  pumpStartedAt: 0,
  pumpStoppedAt: 0,
  fanStartedAt: 0,
  manualLastPress: 0,
  needsWater: false,
}

/** Simulation clock: real time when live, fast-forwarded during backfill. */
let now = Date.now()

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const waterSafe = () => s.water >= chamberConfig.water.minPercent

function setPump(on: boolean) {
  if (on === s.pumpOn) return
  s.pumpOn = on
  if (on) s.pumpStartedAt = now
  else s.pumpStoppedAt = now
}
function setFan(on: boolean) {
  if (on === s.fanOn) return
  s.fanOn = on
  if (on) s.fanStartedAt = now
}
function setMode(m: Mode) {
  if (m === 'manual' && s.mode !== 'manual') {
    s.modeBeforeManual = s.mode
    s.manualLastPress = now
  }
  s.mode = m
  s.needsWater = false
  setPump(false)
  if (m === 'off') setFan(false)
}

/** Same command set as handleCommand() in the firmware. */
function handleCommand(cmd: string) {
  if (cmd === 'mode off' || cmd === 'disarm') return setMode('off')
  if (cmd === 'mode auto' || cmd === 'arm') return setMode('auto')
  if (cmd === 'mode manual') return setMode('manual')
  if (/^(fan|pump) (on|off)$/.test(cmd)) {
    if (s.mode !== 'manual') return
    s.manualLastPress = now
    if (cmd === 'fan on') setFan(true)
    if (cmd === 'fan off') setFan(false)
    if (cmd === 'pump off') setPump(false)
    if (cmd === 'pump on' && waterSafe()) setPump(true)
  }
  // time / calibration commands: nothing to simulate
}

/** Firmware control logic (controlFan / controlPump / manual timeout). */
function control() {
  const c = chamberConfig

  if (s.mode === 'manual' && now - s.manualLastPress >= c.manual.timeoutMinutes * 60_000) {
    setMode(s.modeBeforeManual === 'auto' ? 'auto' : 'off')
  }

  if (s.mode === 'manual') {
    if (s.pumpOn && (now - s.pumpStartedAt >= c.manual.pumpMaxSeconds * 1000 || !waterSafe())) {
      setPump(false)
    }
    return
  }

  if (s.mode === 'off') {
    setPump(false)
    setFan(false)
    return
  }

  // AUTO - fan
  const needFan = s.temperature >= c.temperature.day.fanOn || s.co2 >= c.co2.fanOn
  if (!s.fanOn && needFan) setFan(true)
  else if (
    s.fanOn &&
    s.temperature <= c.temperature.day.fanOff &&
    s.co2 <= c.co2.fanOff &&
    now - s.fanStartedAt >= 30_000
  ) {
    setFan(false)
  }

  // AUTO - pump: 1 s pulses with 60 s rest, between 85 % and 90 % RH
  if (!waterSafe()) return setPump(false)
  if (s.humidity < c.humidity.pumpOn) s.needsWater = true
  else if (s.humidity >= c.humidity.pumpOff) s.needsWater = false
  if (s.pumpOn) {
    if (!s.needsWater || now - s.pumpStartedAt >= 1000) setPump(false)
  } else if (s.needsWater && now - s.pumpStoppedAt >= 60_000) {
    setPump(true)
  }
}

/** Environment drift for one tick. */
function physics() {
  const dt = TICK_MS / 1000
  // Humidity slowly falls; misting raises it fast.
  s.humidity += (s.pumpOn ? 1.6 : -0.035) * dt + rand(-0.05, 0.05)
  // Mushrooms breathe: CO2 builds up; fan clears it.
  s.co2 += (s.fanOn ? -9 : 1.4) * dt + rand(-3, 3)
  // Temperature creeps up slowly; fan cools it.
  s.temperature += (s.fanOn ? -0.006 : 0.0015) * dt + rand(-0.015, 0.015)
  // Pump uses water; "someone refills" the tank when it gets low.
  if (s.pumpOn) s.water -= 0.4 * dt
  if (s.water < chamberConfig.water.minPercent + 3) s.water = 85

  s.humidity = clamp(s.humidity, 60, 99)
  s.co2 = clamp(s.co2, 420, 2500)
  s.temperature = clamp(s.temperature, 22, 33)
}

function snapshot() {
  const hour = new Date().getHours()
  const { dayStartHour, nightStartHour } = chamberConfig.schedule
  return {
    mode: s.mode,
    temperature: Math.round(s.temperature * 10) / 10,
    humidity: Math.round(s.humidity * 10) / 10,
    co2: Math.round(s.co2),
    waterLevel: Math.round(s.water * 10) / 10,
    waterDistance: Math.round((5 + (100 - s.water) * 0.2) * 10) / 10,
    armed: s.mode === 'auto',
    waterSafe: waterSafe(),
    pumpOn: s.pumpOn,
    fanOn: s.fanOn,
    isDay: hour >= dayStartHour && hour < nightStartHour,
  }
}

/** Fill 6 h of history the first time so the charts aren't empty. */
async function backfill(device: Device) {
  if (await Reading.query().where('deviceId', device.id).first()) return
  const rows = []
  const start = DateTime.now().minus({ hours: 6 })
  now = start.toMillis()
  for (let i = 0; i < 360; i++) {
    // 1 simulated minute per row (30 ticks of 2 s)
    for (let k = 0; k < 30; k++) {
      now += TICK_MS
      control()
      physics()
    }
    rows.push({ ...snapshot(), deviceId: device.id, createdAt: start.plus({ minutes: i }) })
  }
  now = Date.now()
  await Reading.createMany(rows)
}

let timer: NodeJS.Timeout | null = null

export async function startChamberSimulator() {
  if (timer) return
  const device = await Device.firstOrCreate({ deviceKey: DEMO_DEVICE_KEY }, { name: DEMO_NAME })
  await backfill(device)

  let busy = false
  timer = setInterval(async () => {
    if (busy) return
    busy = true
    try {
      now = Date.now()
      control()
      physics()
      const commands = await ingestTelemetry(device, snapshot())
      now = Date.now()
      for (const cmd of commands) handleCommand(cmd)
      if (commands.length) control()
    } catch (error) {
      logger.warn({ err: error }, 'demo chamber tick failed')
    } finally {
      busy = false
    }
  }, TICK_MS)

  logger.info(`Demo chamber running ("${DEMO_NAME}")`)
}
