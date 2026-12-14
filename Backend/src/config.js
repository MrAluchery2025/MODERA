import 'dotenv/config'

const integerSetting = (name) => {
  const raw = process.env[name]
  if (!raw) return undefined

  const value = Number(raw)
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${name} must be a non-negative whole number.`)
  }

  return value
}

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL,
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  publicApiUrl: process.env.PUBLIC_API_URL || 'http://localhost:4000',
  supportEmail: process.env.SUPPORT_EMAIL?.trim() || null,
  kenyaShippingFeeKes: integerSetting('KENYA_SHIPPING_FEE_KES'),
  internationalShippingFeeKes: integerSetting('INTERNATIONAL_SHIPPING_FEE_KES'),
  mpesaEnv: process.env.MPESA_ENV || 'sandbox',
  mpesaConsumerKey: process.env.MPESA_CONSUMER_KEY,
  mpesaConsumerSecret: process.env.MPESA_CONSUMER_SECRET,
  mpesaShortcode: process.env.MPESA_SHORTCODE,
  mpesaPasskey: process.env.MPESA_PASSKEY,
  mpesaTransactionType: process.env.MPESA_TRANSACTION_TYPE || 'CustomerPayBillOnline',
  flutterwaveSecretKey: process.env.FLW_SECRET_KEY,
  flutterwaveWebhookHash: process.env.FLW_WEBHOOK_HASH,
  adminApiKey: process.env.ADMIN_API_KEY,
}

export function assertRuntimeConfig() {
  if (!config.databaseUrl) {
    throw new Error('DATABASE_URL is required. Copy .env.example to .env and configure PostgreSQL.')
  }

  if (!['development', 'test', 'production'].includes(config.nodeEnv)) {
    throw new Error('NODE_ENV must be development, test, or production.')
  }

  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
    throw new Error('PORT must be a valid TCP port.')
  }
  if (config.supportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.supportEmail)) {
    throw new Error('SUPPORT_EMAIL must be a valid email address.')
  }

  if (config.nodeEnv === 'production') {
    if (!config.frontendUrl.startsWith('https://') || !config.publicApiUrl.startsWith('https://')) {
      throw new Error('FRONTEND_URL and PUBLIC_API_URL must use HTTPS in production.')
    }
    if (config.mpesaEnv !== 'production') {
      throw new Error('MPESA_ENV must be production when NODE_ENV is production.')
    }
    if (config.kenyaShippingFeeKes === undefined || config.internationalShippingFeeKes === undefined) {
      throw new Error('Both shipping fees must be configured before production startup.')
    }
    if (
      !config.mpesaConsumerKey ||
      !config.mpesaConsumerSecret ||
      !config.mpesaShortcode ||
      !config.mpesaPasskey
    ) {
      throw new Error('Production M-Pesa credentials are required.')
    }
    if (!config.flutterwaveSecretKey || !config.flutterwaveWebhookHash) {
      throw new Error('Production Flutterwave credentials and webhook hash are required.')
    }
    if (!config.adminApiKey || config.adminApiKey.length < 32) {
      throw new Error('ADMIN_API_KEY must contain at least 32 characters.')
    }
    if (process.env.PGSSLMODE !== 'require') {
      throw new Error('PGSSLMODE=require is required for production PostgreSQL connections.')
    }
  }
}
