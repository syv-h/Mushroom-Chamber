import { BaseSeeder } from '@adonisjs/lucid/seeders'
import { DateTime } from 'luxon'
import User from '#models/user'
import Device from '#models/device'
import Reading from '#models/reading'

/**
 * Dev data: an admin user, one chamber with a fixed key, and 6 hours of
 * fake readings so the dashboard has something to draw.
 *
 *   node ace db:seed
 */
export default class MainSeeder extends BaseSeeder {
  static environment = ['development', 'test']

  async run() {
    await User.firstOrCreate(
      { email: 'admin@mushroom.local' },
      { fullName: 'Chamber Admin', password: 'password123' }
    )

    const device = await Device.firstOrCreate(
      { deviceKey: 'dev-chamber-key-change-me' },
      { name: 'Chamber 1' }
    )

    const existing = await Reading.query().where('deviceId', device.id).first()
    if (existing) return

    const rows = []
    const start = DateTime.now().minus({ hours: 6 })
    for (let i = 0; i < 360; i++) {
      const t = i / 360
      const humidity = 87 + 3 * Math.sin(t * Math.PI * 8) + Math.random()
      const temperature = 26 + 3 * Math.sin(t * Math.PI * 2) + Math.random() * 0.5
      const co2 = Math.round(850 + 250 * Math.sin(t * Math.PI * 5) + Math.random() * 40)
      const waterLevel = Math.max(0, 80 - t * 30)
      rows.push({
        deviceId: device.id,
        temperature,
        humidity,
        co2,
        waterDistance: 5 + (100 - waterLevel) * 0.2,
        waterLevel,
        mode: 'auto',
        armed: true,
        waterSafe: waterLevel >= 30,
        pumpOn: humidity < 85,
        fanOn: temperature >= 30 || co2 >= 1000,
        isDay: true,
        createdAt: start.plus({ minutes: i }),
      })
    }
    await Reading.createMany(rows)
    device.lastSeenAt = DateTime.now()
    await device.save()
  }
}
