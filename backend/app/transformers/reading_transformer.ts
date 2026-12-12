import type Reading from '#models/reading'
import { BaseTransformer } from '@adonisjs/core/transformers'

/** SQLite stores booleans as 0/1, so coerce them here. */
export default class ReadingTransformer extends BaseTransformer<Reading> {
  toObject() {
    const r = this.resource
    return {
      ...this.pick(r, [
        'id',
        'deviceId',
        'temperature',
        'humidity',
        'co2',
        'waterDistance',
        'waterLevel',
        'createdAt',
      ]),
      // Older firmware doesn't send mode: derive it from armed
      mode: (r.mode ?? (r.armed ? 'auto' : 'off')) as 'off' | 'auto' | 'manual',
      armed: Boolean(r.armed),
      waterSafe: Boolean(r.waterSafe),
      pumpOn: Boolean(r.pumpOn),
      fanOn: Boolean(r.fanOn),
      isDay: r.isDay === null ? null : Boolean(r.isDay),
    }
  }
}
