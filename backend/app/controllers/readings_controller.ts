import Device from '#models/device'
import Reading from '#models/reading'
import chamberConfig from '#config/chamber'
import { historyValidator } from '#validators/chamber'
import ReadingTransformer from '#transformers/reading_transformer'
import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'

export default class ReadingsController {
  /** GET /devices/:id/readings/latest */
  async latest({ params, response, serialize }: HttpContext) {
    const device = await Device.findOrFail(params.id)
    const reading = await Reading.query().where('deviceId', device.id).orderBy('id', 'desc').first()
    if (!reading) return response.notFound({ error: 'No readings yet' })
    return serialize(ReadingTransformer.transform(reading))
  }

  /** GET /devices/:id/readings?hours=24 — time series for charts. */
  async index({ params, request, serialize }: HttpContext) {
    const device = await Device.findOrFail(params.id)
    const { hours = 24 } = await request.validateUsing(historyValidator, {
      data: request.qs(),
    })

    const since = DateTime.now().minus({ hours })
    const readings = await Reading.query()
      .where('deviceId', device.id)
      .where('createdAt', '>=', since.toSQL({ includeOffset: false })!)
      .orderBy('id', 'desc')
      .limit(chamberConfig.maxHistoryRows)

    // TODO: downsample (e.g. 1-minute buckets) once data volume grows.
    return serialize(ReadingTransformer.transform(readings.reverse()))
  }
}
