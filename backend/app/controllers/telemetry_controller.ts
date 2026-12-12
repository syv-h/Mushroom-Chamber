import Device from '#models/device'
import { telemetryValidator } from '#validators/chamber'
import { ingestTelemetry } from '#services/telemetry_service'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * Endpoint used by the ESP32 (not by the browser).
 *
 *   POST /api/v1/device/telemetry
 *   Header: X-Device-Key: <device key>
 *   Body:   { mode, temperature, humidity, co2, waterDistance, waterLevel,
 *             armed, waterSafe, pumpOn, fanOn, isDay }
 *
 * Response: { commands: ["mode manual", "fan on", ...] }
 * The ESP32 runs each returned string through handleCommand().
 */
export default class TelemetryController {
  async store({ request, response }: HttpContext) {
    const key = request.header('x-device-key')
    const device = key ? await Device.findBy('deviceKey', key) : null
    if (!device) {
      return response.unauthorized({ error: 'Unknown device key' })
    }

    const data = await request.validateUsing(telemetryValidator)
    const commands = await ingestTelemetry(device, data)
    return { commands }
  }
}
