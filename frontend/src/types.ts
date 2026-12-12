/** Shapes returned by the AdonisJS API (see backend/app/transformers). */

export type ControlMode = 'off' | 'auto' | 'manual'

export interface Reading {
  id: number
  deviceId: number
  temperature: number | null
  humidity: number | null
  co2: number | null
  waterDistance: number | null
  waterLevel: number | null
  mode: ControlMode
  armed: boolean
  waterSafe: boolean
  pumpOn: boolean
  fanOn: boolean
  isDay: boolean | null
  createdAt: string
}

export interface Device {
  id: number
  name: string
  lastSeenAt: string | null
  createdAt: string
  isOnline: boolean
  latest?: Reading | null
}

export interface DeviceCommand {
  id: number
  deviceId: number
  command: string
  status: 'pending' | 'sent' | 'expired'
  sentAt: string | null
  createdAt: string
}

export interface ChamberConfig {
  humidity: { pumpOn: number; pumpOff: number }
  water: { minPercent: number }
  temperature: {
    day: { fanOn: number; fanOff: number }
    night: { fanOn: number; fanOff: number }
  }
  co2: { fanOn: number; fanOff: number }
  schedule: { dayStartHour: number; nightStartHour: number }
  manual: { pumpMaxSeconds: number; timeoutMinutes: number }
  offlineAfterSeconds: number
  commandTtlSeconds: number
}

export type MetricKey = 'temperature' | 'humidity' | 'co2' | 'waterLevel'
