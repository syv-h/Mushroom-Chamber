/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  auth: {
    newAccount: {
      store: typeof routes['auth.new_account.store']
    }
    accessTokens: {
      store: typeof routes['auth.access_tokens.store']
    }
  }
  profile: {
    profile: {
      show: typeof routes['profile.profile.show']
    }
    accessTokens: {
      destroy: typeof routes['profile.access_tokens.destroy']
    }
  }
  device: {
    telemetry: typeof routes['device.telemetry']
  }
  chamberConfig: {
    show: typeof routes['chamber_config.show']
  }
  devices: {
    index: typeof routes['devices.index']
    store: typeof routes['devices.store']
    show: typeof routes['devices.show']
    destroy: typeof routes['devices.destroy']
  }
  readings: {
    index: typeof routes['readings.index']
    latest: typeof routes['readings.latest']
  }
  commands: {
    index: typeof routes['commands.index']
    store: typeof routes['commands.store']
  }
}
