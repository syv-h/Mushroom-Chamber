import { BaseSchema } from '@adonisjs/lucid/schema'

/** Control mode reported by the firmware: "off" | "auto" | "manual". */
export default class extends BaseSchema {
  protected tableName = 'readings'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('mode', 8).nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('mode')
    })
  }
}
