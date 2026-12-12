/**
 * Chamber control thresholds.
 * These MIRROR the constants in the ESP32 firmware (mushroom_chamber.ino).
 * The firmware is still the one making control decisions; the backend only
 * exposes these so the dashboard can draw threshold lines and status colours.
 * If you change them here, change them in the firmware too.
 */
const chamberConfig = {
  humidity: { pumpOn: 85, pumpOff: 90 },
  water: { minPercent: 30 },
  temperature: {
    day: { fanOn: 30, fanOff: 28 },
    night: { fanOn: 30, fanOff: 28 },
  },
  co2: { fanOn: 1000, fanOff: 800 },
  schedule: { dayStartHour: 8, nightStartHour: 20 },
  manual: { pumpMaxSeconds: 5, timeoutMinutes: 10 },

  /** Device is shown as offline after this many seconds without telemetry. */
  offlineAfterSeconds: 30,
  /**
   * Queued commands older than this are dropped instead of delivered, so a
   * button pressed while the chamber was offline can't fire minutes later.
   */
  commandTtlSeconds: 30,
  /** Upper bound for rows returned by the history endpoint. */
  maxHistoryRows: 5000,
}

export default chamberConfig
