import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Commands queued from the web UI. The ESP32 picks them up on its next
 * telemetry POST and feeds each one into handleCommand(), so the text is
 * exactly a serial command ("arm", "disarm", "time 08:00", "t 27.0", ...).
 */
export default class extends BaseSchema {
  protected tableName = 'device_commands'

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
      table
        .integer('user_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')

      table.string('command', 32).notNullable()
      // pending -> sent (delivered to the ESP32)
      table.string('status', 16).notNullable().defaultTo('pending')
      table.timestamp('sent_at').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['device_id', 'status'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
