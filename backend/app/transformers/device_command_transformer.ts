import type DeviceCommand from '#models/device_command'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class DeviceCommandTransformer extends BaseTransformer<DeviceCommand> {
  toObject() {
    return this.pick(this.resource, ['id', 'deviceId', 'command', 'status', 'sentAt', 'createdAt'])
  }
}
