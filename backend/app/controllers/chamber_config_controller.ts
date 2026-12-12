import chamberConfig from '#config/chamber'

export default class ChamberConfigController {
  /** GET /chamber/config — thresholds mirrored from the firmware. */
  async show() {
    return chamberConfig
  }
}
