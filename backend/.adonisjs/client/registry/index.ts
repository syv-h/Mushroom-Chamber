/* eslint-disable prettier/prettier */
import type { AdonisEndpoint } from '@tuyau/core/types'
import type { Registry } from './schema.d.ts'
import type { ApiDefinition } from './tree.d.ts'

export type { Route, Path } from './schema.d.ts'

const placeholder: any = {}

const routes = {
  'auth.new_account.store': {
    methods: ["POST"],
    pattern: '/api/v1/auth/signup',
    tokens: [[0,"api"],[0,"v1"],[0,"auth"],[0,"signup"]],
    types: placeholder as Registry['auth.new_account.store']['types'],
  },
  'auth.access_tokens.store': {
    methods: ["POST"],
    pattern: '/api/v1/auth/login',
    tokens: [[0,"api"],[0,"v1"],[0,"auth"],[0,"login"]],
    types: placeholder as Registry['auth.access_tokens.store']['types'],
  },
  'profile.profile.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/account/profile',
    tokens: [[0,"api"],[0,"v1"],[0,"account"],[0,"profile"]],
    types: placeholder as Registry['profile.profile.show']['types'],
  },
  'profile.access_tokens.destroy': {
    methods: ["POST"],
    pattern: '/api/v1/account/logout',
    tokens: [[0,"api"],[0,"v1"],[0,"account"],[0,"logout"]],
    types: placeholder as Registry['profile.access_tokens.destroy']['types'],
  },
  'device.telemetry': {
    methods: ["POST"],
    pattern: '/api/v1/device/telemetry',
    tokens: [[0,"api"],[0,"v1"],[0,"device"],[0,"telemetry"]],
    types: placeholder as Registry['device.telemetry']['types'],
  },
  'chamber_config.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/chamber/config',
    tokens: [[0,"api"],[0,"v1"],[0,"chamber"],[0,"config"]],
    types: placeholder as Registry['chamber_config.show']['types'],
  },
  'devices.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/devices',
    tokens: [[0,"api"],[0,"v1"],[0,"devices"]],
    types: placeholder as Registry['devices.index']['types'],
  },
  'devices.store': {
    methods: ["POST"],
    pattern: '/api/v1/devices',
    tokens: [[0,"api"],[0,"v1"],[0,"devices"]],
    types: placeholder as Registry['devices.store']['types'],
  },
  'devices.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/devices/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"devices"],[1,"id"]],
    types: placeholder as Registry['devices.show']['types'],
  },
  'devices.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/devices/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"devices"],[1,"id"]],
    types: placeholder as Registry['devices.destroy']['types'],
  },
  'readings.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/devices/:id/readings',
    tokens: [[0,"api"],[0,"v1"],[0,"devices"],[1,"id"],[0,"readings"]],
    types: placeholder as Registry['readings.index']['types'],
  },
  'readings.latest': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/devices/:id/readings/latest',
    tokens: [[0,"api"],[0,"v1"],[0,"devices"],[1,"id"],[0,"readings"],[0,"latest"]],
    types: placeholder as Registry['readings.latest']['types'],
  },
  'commands.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/devices/:id/commands',
    tokens: [[0,"api"],[0,"v1"],[0,"devices"],[1,"id"],[0,"commands"]],
    types: placeholder as Registry['commands.index']['types'],
  },
  'commands.store': {
    methods: ["POST"],
    pattern: '/api/v1/devices/:id/commands',
    tokens: [[0,"api"],[0,"v1"],[0,"devices"],[1,"id"],[0,"commands"]],
    types: placeholder as Registry['commands.store']['types'],
  },
} as const satisfies Record<string, AdonisEndpoint>

export { routes }

export const registry = {
  routes,
  $tree: {} as ApiDefinition,
}

declare module '@tuyau/core/types' {
  export interface UserRegistry {
    routes: typeof routes
    $tree: ApiDefinition
  }
}
