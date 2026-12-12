import type Device from '#models/device'
import { BaseTransformer } from '@adonisjs/core/transformers'
import ReadingTransformer from '#transformers/reading_transformer'

/** Never exposes deviceKey; that is only returned once, on creation. */
export default class DeviceTransformer extends BaseTransformer<Device> {
  toObject() {
    return {
      ...this.pick(this.resource, ['id', 'name', 'lastSeenAt', 'createdAt']),
      isOnline: this.resource.isOnline,
      latest: this.when(this.resource.latest !== undefined, () =>
        ReadingTransformer.transform(this.resource.latest ?? null)
      ),
    }
  }
}
