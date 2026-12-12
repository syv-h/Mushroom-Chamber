import type Device from '#models/device'
import Reading from '#models/reading'
import DeviceCommand from '#models/device_command'
import chamberConfig from '#config/chamber'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'

export interface TelemetryData {
  mode?: 'off' | 'auto' | 'manual'
  temperature?: number | null
  humidity?: number | null
  co2?: number | null
  waterDistance?: number | null
  waterLevel?: number | null
  armed: boolean
  waterSafe: boolean
  pumpOn: boolean
  fanOn: boolean
  isDay?: boolean | null
}

/**
 * Stores one telemetry snapshot and hands back the device's queued commands.
 * Used by the HTTP endpoint (real ESP32) and by the demo simulator.
 */
export async function ingestTelemetry(device: Device, data: TelemetryData): Promise<string[]> {
  return db.transaction(async (trx) => {
    await Reading.create({ ...data, deviceId: device.id }, { client: trx })

    device.useTransaction(trx)
    device.lastSeenAt = DateTime.now()
    await device.save()

    // Drop stale commands (pressed while the chamber was offline).
    const cutoff = DateTime.now().minus({ seconds: chamberConfig.commandTtlSeconds })
    await DeviceCommand.query({ client: trx })
      .where('deviceId', device.id)
      .where('status', 'pending')
      .where('createdAt', '<', cutoff.toSQL({ includeOffset: false })!)
      .update({ status: 'expired' })

    // Hand over queued commands, oldest first, and mark them delivered.
    const pending = await DeviceCommand.query({ client: trx })
      .where('deviceId', device.id)
      .where('status', 'pending')
      .orderBy('id', 'asc')
      .limit(10)

    const now = DateTime.now()
    for (const cmd of pending) {
      cmd.useTransaction(trx)
      cmd.status = 'sent'
      cmd.sentAt = now
      await cmd.save()
    }
    return pending.map((c) => c.command)
  })
}
