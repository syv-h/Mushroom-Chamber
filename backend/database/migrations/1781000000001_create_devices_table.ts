import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * One row per physical chamber (ESP32 board).
 * The ESP32 authenticates with `device_key` sent in the X-Device-Key header.
 */
export default class extends BaseSchema {
  protected tableName = 'devices'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table.string('name').notNullable()
      table.string('device_key', 64).notNullable().unique()
      table.timestamp('last_seen_at').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
