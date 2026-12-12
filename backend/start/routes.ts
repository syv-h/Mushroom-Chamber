/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import { middleware } from '#start/kernel'
import router from '@adonisjs/core/services/router'
import { controllers } from '#generated/controllers'

router.get('/', () => {
  return { name: 'mushroom-chamber-api', status: 'ok' }
})

router
  .group(() => {
    router
      .group(() => {
        router.post('signup', [controllers.NewAccount, 'store'])
        router.post('login', [controllers.AccessTokens, 'store'])
      })
      .prefix('auth')
      .as('auth')

    router
      .group(() => {
        router.get('profile', [controllers.Profile, 'show'])
        router.post('logout', [controllers.AccessTokens, 'destroy'])
      })
      .prefix('account')
      .as('profile')
      .use(middleware.auth())

    /*
    | ESP32 -> backend. Authenticated by the X-Device-Key header, not a user token.
    */
    router.post('device/telemetry', [controllers.Telemetry, 'store']).as('device.telemetry')

    /*
    | Dashboard API (Vue frontend). Open access - no login.
    | NOTE: anyone who can reach this server can view and control the chamber.
    | To require login again, add `.use(middleware.auth())` to this group.
    */
    router.group(() => {
      router.get('chamber/config', [controllers.ChamberConfig, 'show'])

      router.get('devices', [controllers.Devices, 'index'])
      router.post('devices', [controllers.Devices, 'store'])
      router.get('devices/:id', [controllers.Devices, 'show'])
      router.delete('devices/:id', [controllers.Devices, 'destroy'])

      router.get('devices/:id/readings', [controllers.Readings, 'index'])
      router.get('devices/:id/readings/latest', [controllers.Readings, 'latest'])

      router.get('devices/:id/commands', [controllers.Commands, 'index'])
      router.post('devices/:id/commands', [controllers.Commands, 'store'])
    })
  })
  .prefix('/api/v1')
