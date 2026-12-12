import Device from '#models/device'
import DeviceCommand from '#models/device_command'
import { commandValidator } from '#validators/chamber'
import DeviceCommandTransformer from '#transformers/device_command_transformer'
import type { HttpContext } from '@adonisjs/core/http'

export default class CommandsController {
  /** GET /devices/:id/commands — recent command log. */
  async index({ params, serialize }: HttpContext) {
    const device = await Device.findOrFail(params.id)
    const commands = await DeviceCommand.query()
      .where('deviceId', device.id)
      .orderBy('id', 'desc')
      .limit(50)
    return serialize(DeviceCommandTransformer.transform(commands))
  }

  /**
   * POST /devices/:id/commands  { command: "arm" }
   * Queued until the ESP32's next telemetry POST picks it up.
   */
  async store({ params, request, response, serialize }: HttpContext) {
    const device = await Device.findOrFail(params.id)
    const { command } = await request.validateUsing(commandValidator)
    const cmd = await DeviceCommand.create({
      deviceId: device.id,
      userId: null,
      command,
      status: 'pending',
    })
    response.status(201)
    return serialize(DeviceCommandTransformer.transform(cmd))
  }
}
