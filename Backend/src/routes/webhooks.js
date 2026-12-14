import { createHmac, timingSafeEqual } from 'node:crypto'
import { Router } from 'express'
import { AppError } from '../errors.js'
import {
  completePayment,
  failPendingOrder,
  hashCallbackToken,
} from '../services/orders.js'
import { verifyFlutterwaveTransaction } from '../services/payments.js'

const sameSecret = (received, expected) => {
  if (!received || !expected) return false
  const receivedBytes = Buffer.from(received)
  const expectedBytes = Buffer.from(expected)
  return receivedBytes.length === expectedBytes.length &&
    timingSafeEqual(receivedBytes, expectedBytes)
}

export function createWebhooksRouter(pool, config) {
  const router = Router()

  router.post('/flutterwave', async (request, response) => {
    if (!config.flutterwaveWebhookHash) {
      throw new AppError(503, 'flutterwave_webhook_not_configured', 'Flutterwave webhook verification is not configured.')
    }
    if (!Buffer.isBuffer(request.body)) {
      throw new AppError(400, 'invalid_webhook', 'Webhook body must be JSON.')
    }
    const signature = createHmac('sha256', config.flutterwaveWebhookHash)
      .update(request.body)
      .digest('base64')
    const legacySecretMatches = sameSecret(
      request.get('verif-hash'),
      config.flutterwaveWebhookHash
    )
    const signatureMatches = sameSecret(
      request.get('flutterwave-signature'),
      signature
    )
    if (!legacySecretMatches && !signatureMatches) {
      throw new AppError(401, 'invalid_webhook_signature', 'Webhook signature is invalid.')
    }

    let event
    try {
      event = JSON.parse(request.body.toString('utf8'))
    } catch {
      throw new AppError(400, 'invalid_webhook', 'Webhook body is not valid JSON.')
    }

    const transactionId = event?.data?.id
    if (!transactionId) {
      throw new AppError(400, 'invalid_webhook', 'Webhook is missing a transaction ID.')
    }

    const verification = await verifyFlutterwaveTransaction(transactionId, config)
    const transaction = verification?.data
    if (
      verification?.status !== 'success' ||
      transaction?.status !== 'successful' ||
      !transaction?.tx_ref
    ) {
      return response.json({ received: true })
    }

    const completed = await completePayment(
      pool,
      transaction.tx_ref,
      transaction.amount,
      transaction.currency,
      String(transaction.id)
    )
    if (!completed) {
      throw new AppError(400, 'payment_verification_mismatch', 'Verified payment does not match the order.')
    }

    return response.json({ received: true })
  })

  router.post('/mpesa/:token', async (request, response) => {
    const tokenHash = hashCallbackToken(request.params.token)
    if (!Buffer.isBuffer(request.body)) {
      throw new AppError(400, 'invalid_mpesa_callback', 'Callback body must be JSON.')
    }

    let payload
    try {
      payload = JSON.parse(request.body.toString('utf8'))
    } catch {
      throw new AppError(400, 'invalid_mpesa_callback', 'Callback body is not valid JSON.')
    }

    const { rows: [order] } = await pool.query(
      `SELECT id, reference, status, total_kes, provider_reference,
              callback_token_hash
       FROM orders
       WHERE callback_token_hash = $1 AND payment_provider = 'mpesa'`,
      [tokenHash]
    )
    if (!order || !['pending_payment', 'expired', 'failed', 'paid', 'paid_review'].includes(order.status)) {
      return response.status(404).json({ ResultCode: 1, ResultDesc: 'Not found' })
    }

    const callback = payload?.Body?.stkCallback
    if (!callback || (
      order.provider_reference &&
      callback.CheckoutRequestID !== order.provider_reference
    )) {
      throw new AppError(400, 'invalid_mpesa_callback', 'M-Pesa callback does not match this order.')
    }

    if (Number(callback.ResultCode) !== 0) {
      await failPendingOrder(pool, order.id)
      return response.json({ ResultCode: 0, ResultDesc: 'Accepted' })
    }

    const items = callback.CallbackMetadata?.Item || []
    const metadata = Object.fromEntries(items.map((item) => [item.Name, item.Value]))
    const amount = Number(metadata.Amount)
    const receipt = typeof metadata.MpesaReceiptNumber === 'string'
      ? metadata.MpesaReceiptNumber
      : ''

    if (!Number.isFinite(amount) || !receipt) {
      throw new AppError(400, 'invalid_mpesa_callback', 'M-Pesa callback is missing payment confirmation details.')
    }

    const completed = await completePayment(
      pool,
      order.reference,
      amount,
      'KES',
      receipt
    )
    if (!completed) {
      throw new AppError(400, 'payment_verification_mismatch', 'M-Pesa payment does not match the order.')
    }

    return response.json({ ResultCode: 0, ResultDesc: 'Accepted' })
  })

  return router
}
