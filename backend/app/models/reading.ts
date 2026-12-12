import { ReadingSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Device from '#models/device'

export default class Reading extends ReadingSchema {
  @belongsTo(() => Device)
  declare device: BelongsTo<typeof Device>
}
