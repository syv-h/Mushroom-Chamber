import Device from '#models/device'
import Reading from '#models/reading'
import { createDeviceValidator } from '#validators/chamber'
import DeviceTransformer from '#transformers/device_transformer'
import type { HttpContext } from '@adonisjs/core/http'

export default class DevicesController {
  /** GET /devices — every chamber with its latest reading. */
  async index({ serialize }: HttpContext) {
    const devices = await Device.query().orderBy('id', 'asc')
    for (const device of devices) {
      device.latest = await Reading.query()
        .where('deviceId', device.id)
        .orderBy('id', 'desc')
        .first()
    }
    return serialize(DeviceTransformer.transform(devices))
  }

  /** GET /devices/:id */
  async show({ params, serialize }: HttpContext) {
    const device = await Device.findOrFail(params.id)
    return serialize(DeviceTransformer.transform(device))
  }

  /**
   * POST /devices — register a new chamber.
   * The device key is returned ONCE here; paste it into the firmware.
   */
  async store({ request, response, serialize }: HttpContext) {
    const { name } = await request.validateUsing(createDeviceValidator)
    const device = await Device.create({ name, deviceKey: Device.generateKey() })
    response.status(201)
    return serialize({
      device: DeviceTransformer.transform(device),
      deviceKey: device.deviceKey,
    })
  }

  /** DELETE /devices/:id */
  async destroy({ params, response }: HttpContext) {
    const device = await Device.findOrFail(params.id)
    await device.delete()
    return response.noContent()
  }
}
