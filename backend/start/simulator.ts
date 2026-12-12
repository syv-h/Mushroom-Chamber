/*
|--------------------------------------------------------------------------
| Demo chamber
|--------------------------------------------------------------------------
| Starts the simulated chamber when the HTTP server is running in
| development. Set CHAMBER_SIMULATOR=false in .env to turn it off
| (or =true to force it on in production).
*/
import app from '@adonisjs/core/services/app'
import env from '#start/env'

const enabled = env.get('CHAMBER_SIMULATOR') ?? app.inDev

if (enabled && app.getEnvironment() === 'web') {
  app.ready(async () => {
    const { startChamberSimulator } = await import('#services/chamber_simulator')
    await startChamberSimulator()
  })
}
