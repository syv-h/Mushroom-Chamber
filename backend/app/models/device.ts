import { DeviceSchema } from '#database/schema'
import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import { DateTime } from 'luxon'
import { randomBytes } from 'node:crypto'
import Reading from '#models/reading'
import DeviceCommand from '#models/device_command'
import chamberConfig from '#config/chamber'

export default class Device extends DeviceSchema {
  @hasMany(() => Reading)
  declare readings: HasMany<typeof Reading>

  @hasMany(() => DeviceCommand)
  declare commands: HasMany<typeof DeviceCommand>

  /** Not a DB column: filled in by DevicesController.index for the overview. */
  latest?: Reading | null

  /** A device is "online" if it posted telemetry recently. */
  get isOnline() {
    if (!this.lastSeenAt) return false
    return DateTime.now().diff(this.lastSeenAt).as('seconds') <= chamberConfig.offlineAfterSeconds
  }

  static generateKey() {
    return randomBytes(24).toString('hex')
  }
}
