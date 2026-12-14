import cors from 'cors'
import express from 'express'
import rateLimit from 'express-rate-limit'
import helmet from 'helmet'
import { AppError } from './errors.js'
import { createAdminRouter } from './routes/admin.js'
import { createCheckoutRouter } from './routes/checkout.js'
import { createProductsRouter } from './routes/products.js'
import { createWebhooksRouter } from './routes/webhooks.js'

export function createApp(pool, config) {
  const app = express()
  const frontendOrigin = new URL(config.frontendUrl).origin
  const allowedOrigins = new Set([
    frontendOrigin,
    ...(config.nodeEnv === 'development'
      ? ['http://localhost:5173', 'http://127.0.0.1:5173']
      : []),
  ])

  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) return callback(null, true)
      return callback(new AppError(403, 'origin_not_allowed', 'This website is not allowed to use the API.'))
    },
  }))

  app.use(
    '/api/webhooks',
    express.raw({ type: 'application/json', limit: '32kb' }),
    createWebhooksRouter(pool, config)
  )
  app.use(express.json({ limit: '32kb' }))

  app.get('/api/health', async (_request, response) => {
    await pool.query('SELECT 1')
    response.json({ status: 'ok' })
  })

  app.get('/api/store-info', (_request, response) => {
    response.json({ supportEmail: config.supportEmail })
  })

  app.use('/api/products', createProductsRouter(pool))
  app.use('/api/checkout', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  }), createCheckoutRouter(pool, config))
  app.use('/api/admin', createAdminRouter(pool, config))

  app.use((_request, _response, next) => {
    next(new AppError(404, 'not_found', 'The requested API route does not exist.'))
  })

  app.use((error, _request, response, _next) => {
    const status = error instanceof AppError ? error.status : 500
    const code = error instanceof AppError ? error.code : 'internal_error'
    const message = error instanceof AppError
      ? error.message
      : 'The server could not complete the request.'

    if (!(error instanceof AppError)) {
      console.error('Unhandled API error:', error.message)
    }

    response.status(status).json({ error: { code, message } })
  })

  return app
}
