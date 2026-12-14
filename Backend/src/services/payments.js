import { AppError } from '../errors.js'
import { normalizeKenyanPhone } from './orders.js'

const requestJson = async (url, options) => {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(12000),
  })
  const body = await response.json().catch(() => null)

  if (!response.ok) {
    throw new AppError(502, 'payment_provider_error', 'The payment provider could not process the request.')
  }

  return body
}

function assertMpesaConfig(config) {
  const required = [
    config.mpesaConsumerKey,
    config.mpesaConsumerSecret,
    config.mpesaShortcode,
    config.mpesaPasskey,
  ]
  if (required.some((value) => !value)) {
    throw new AppError(503, 'mpesa_not_configured', 'M-Pesa checkout is not configured yet.')
  }

  if (config.mpesaEnv !== 'sandbox' && config.mpesaEnv !== 'production') {
    throw new AppError(503, 'mpesa_environment_invalid', 'MPESA_ENV must be sandbox or production.')
  }

}

function darajaBaseUrl(environment) {
  return environment === 'production'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke'
}

async function getMpesaAccessToken(config) {
  const credentials = Buffer.from(
    `${config.mpesaConsumerKey}:${config.mpesaConsumerSecret}`
  ).toString('base64')
  const response = await requestJson(
    `${darajaBaseUrl(config.mpesaEnv)}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: `Basic ${credentials}` } }
  )

  if (!response?.access_token) {
    throw new AppError(502, 'mpesa_auth_failed', 'M-Pesa authentication failed.')
  }
  return response.access_token
}

function darajaTimestamp() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}${values.month}${values.day}${values.hour}${values.minute}${values.second}`
}

export async function initiateMpesa(order, customerPhone, config, token) {
  assertMpesaConfig(config)
  const phone = normalizeKenyanPhone(customerPhone)
  const timestamp = darajaTimestamp()
  const password = Buffer.from(
    `${config.mpesaShortcode}${config.mpesaPasskey}${timestamp}`
  ).toString('base64')
  const accessToken = await getMpesaAccessToken(config)
  const callbackUrl = new URL(
    `/api/webhooks/mpesa/${token}`,
    config.publicApiUrl
  ).toString()

  const response = await requestJson(
    `${darajaBaseUrl(config.mpesaEnv)}/mpesa/stkpush/v1/processrequest`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        BusinessShortCode: config.mpesaShortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: config.mpesaTransactionType,
        Amount: order.total_kes,
        PartyA: phone,
        PartyB: config.mpesaShortcode,
        PhoneNumber: phone,
        CallBackURL: callbackUrl,
        AccountReference: order.reference.slice(0, 12),
        TransactionDesc: `MODERA order ${order.reference}`,
      }),
    }
  )

  if (String(response?.ResponseCode) !== '0' || !response?.CheckoutRequestID) {
    throw new AppError(502, 'mpesa_request_rejected', 'M-Pesa did not accept the payment request.')
  }

  return {
    providerReference: response.CheckoutRequestID,
    callbackToken: token,
    checkoutUrl: null,
  }
}

export async function initiateFlutterwave(order, customer, config) {
  if (!config.flutterwaveSecretKey || !config.flutterwaveWebhookHash) {
    throw new AppError(503, 'flutterwave_not_configured', 'Card checkout is not configured yet.')
  }

  const response = await requestJson('https://api.flutterwave.com/v3/payments', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.flutterwaveSecretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      tx_ref: order.reference,
      amount: order.total_kes,
      currency: 'KES',
      redirect_url: `${config.frontendUrl.replace(/\/$/, '')}/cart?order=${encodeURIComponent(order.reference)}`,
      payment_options: 'card',
      customer: {
        email: customer.email,
        name: customer.name,
        phonenumber: customer.phone,
      },
      meta: { order_reference: order.reference },
      customizations: {
        title: 'MODERA',
        description: `Order ${order.reference}`,
      },
    }),
  })

  if (response?.status !== 'success' || !response?.data?.link) {
    throw new AppError(502, 'flutterwave_request_rejected', 'Card checkout could not be started.')
  }
  const checkoutUrl = new URL(response.data.link)
  if (checkoutUrl.protocol !== 'https:' || checkoutUrl.hostname !== 'checkout.flutterwave.com') {
    throw new AppError(502, 'flutterwave_checkout_url_invalid', 'The payment provider returned an invalid checkout link.')
  }

  return {
    providerReference: order.reference,
    callbackToken: null,
    checkoutUrl: checkoutUrl.toString(),
  }
}

export async function verifyFlutterwaveTransaction(transactionId, config) {
  if (!config.flutterwaveSecretKey) {
    throw new AppError(503, 'flutterwave_not_configured', 'Card payments are not configured.')
  }

  return requestJson(
    `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`,
    {
      headers: {
        Authorization: `Bearer ${config.flutterwaveSecretKey}`,
      },
    }
  )
}
