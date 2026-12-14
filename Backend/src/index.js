import { assertRuntimeConfig, config } from './config.js'
import { initializeDatabase, pool } from './db.js'
import { createApp } from './app.js'

try {
  assertRuntimeConfig()
  await initializeDatabase()
  const app = createApp(pool, config)
  const server = app.listen(config.port, () => {
    console.log(`MODERA API listening on port ${config.port}`)
  })

  const shutdown = async () => {
    server.close(async () => {
      await pool.end()
      process.exit(0)
    })
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
} catch (error) {
  console.error('Unable to start MODERA API:', error.message)
  process.exitCode = 1
}
