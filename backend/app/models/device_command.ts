import { DeviceCommandSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Device from '#models/device'

export type CommandStatus = 'pending' | 'sent' | 'expired'

export default class DeviceCommand extends DeviceCommandSchema {
  @belongsTo(() => Device)
  declare device: BelongsTo<typeof Device>
}
