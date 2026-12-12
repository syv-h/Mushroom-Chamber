import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Telemetry snapshot posted by the ESP32 every few seconds.
 * Mirrors the values the firmware prints in printStatus().
 * Sensor values are nullable because the firmware reports NAN / WAIT/ERR.
 */
export default class extends BaseSchema {
  protected tableName = 'readings'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table
        .integer('device_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('devices')
        .onDelete('CASCADE')

      // SHT31
      table.float('temperature').nullable()
      table.float('humidity').nullable()
      // SCD40
      table.integer('co2').nullable()
      // HC-SR04
      table.float('water_distance').nullable()
      table.float('water_level').nullable()

      // Controller state
      table.boolean('armed').notNullable().defaultTo(false)
      table.boolean('water_safe').notNullable().defaultTo(false)
      table.boolean('pump_on').notNullable().defaultTo(false)
      table.boolean('fan_on').notNullable().defaultTo(false)
      table.boolean('is_day').nullable()

      table.timestamp('created_at').notNullable()
      table.index(['device_id', 'created_at'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
