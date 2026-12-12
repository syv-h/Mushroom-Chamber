import vine from '@vinejs/vine'

const nullableNumber = () => vine.number().nullable().optional()

/**
 * Body the ESP32 sends to POST /api/v1/device/telemetry.
 * Send null (or omit) for any sensor that reads NAN.
 */
export const telemetryValidator = vine.create({
  temperature: nullableNumber(),
  humidity: nullableNumber(),
  co2: vine.number().min(0).nullable().optional(),
  waterDistance: nullableNumber(),
  waterLevel: vine.number().min(0).max(100).nullable().optional(),
  mode: vine.enum(['off', 'auto', 'manual']).optional(),
  armed: vine.boolean(),
  waterSafe: vine.boolean(),
  pumpOn: vine.boolean(),
  fanOn: vine.boolean(),
  isDay: vine.boolean().nullable().optional(),
})

/**
 * Only commands the firmware's handleCommand() understands are allowed.
 * See firmware/mushroom_chamber.ino -> handleCommand().
 */
export const COMMAND_PATTERN =
  /^(arm|disarm|status|empty|full|resetwater|r|mode (off|auto|manual)|fan (on|off)|pump (on|off)|time ([01]\d|2[0-3]):[0-5]\d|[tdh] \d{1,3}(\.\d{1,2})?)$/

export const commandValidator = vine.create({
  command: vine.string().trim().toLowerCase().maxLength(32).regex(COMMAND_PATTERN),
})

export const createDeviceValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(64),
})

export const historyValidator = vine.create({
  /** Look-back window in hours (default 24, max 30 days). */
  hours: vine.number().min(1).max(720).optional(),
})
