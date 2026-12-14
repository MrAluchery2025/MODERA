import { randomBytes } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../errors.js'
import {
  createPendingOrder,
  failPendingOrder,
  getPublicOrderStatus,
  normalizeKenyanPhone,
  storePaymentReference,
} from '../services/orders.js'
import { initiateFlutterwave, initiateMpesa } from '../services/payments.js'

const checkoutSchema = z.object({
  customer: z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254),
    phone: z.string().trim().min(7).max(32),
  }),
  shipping: z.object({
    address: z.string().trim().min(4).max(200),
    city: z.string().trim().min(2).max(100),
    region: z.string().trim().max(100).default(''),
    postalCode: z.string().trim().max(20).default(''),
    country: z.string().trim().min(2).max(80),
  }),
  items: z.array(z.object({
    productId: z.number().int().positive(),
    quantity: z.number().int().min(1).max(10),
  })).min(1).max(20),
  paymentProvider: z.enum(['mpesa', 'flutterwave']),
})

const idempotencyKeySchema = z.string().uuid()

export function createCheckoutRouter(pool, config) {
  const router = Router()

  router.get('/options', (_request, response) => {
    response.json({
      currency: 'KES',
      shippingConfigured:
        config.kenyaShippingFeeKes !== undefined &&
        config.internationalShippingFeeKes !== undefined,
      shippingFeesKes: {
        kenya: config.kenyaShippingFeeKes ?? null,
        international: config.internationalShippingFeeKes ?? null,
      },
      paymentMethods: {
        mpesa: Boolean(
          config.mpesaConsumerKey &&
          config.mpesaConsumerSecret &&
          config.mpesaShortcode &&
          config.mpesaPasskey
        ),
        flutterwave: Boolean(config.flutterwaveSecretKey && config.flutterwaveWebhookHash),
      },
    })
  })

  router.post('/', async (request, response) => {
    const parsed = checkoutSchema.safeParse(request.body)
    if (!parsed.success) {
      throw new AppError(400, 'invalid_checkout', 'Check the customer, delivery, and item details and try again.')
    }

    const key = idempotencyKeySchema.safeParse(request.get('Idempotency-Key'))
    if (!key.success) {
      throw new AppError(400, 'idempotency_key_required', 'A valid checkout request ID is required.')
    }

    const input = parsed.data
    const countryIsKenya = ['KE', 'KENYA'].includes(input.shipping.country.toUpperCase())
    if (input.paymentProvider === 'mpesa' && !countryIsKenya) {
      throw new AppError(400, 'mpesa_kenya_only', 'M-Pesa checkout is available for Kenyan delivery addresses only.')
    }
    if (input.paymentProvider === 'mpesa') {
      normalizeKenyanPhone(input.customer.phone)
    }

    const order = await createPendingOrder(
      pool,
      input,
      input.paymentProvider,
      key.data,
      config
    )

    if (order.reused) {
      if (order.status !== 'pending_payment') {
        throw new AppError(409, 'checkout_not_pending', 'This checkout has already been completed or closed.')
      }
      return response.json({
        orderReference: order.reference,
        status: order.status,
        totalKes: Number(order.total_kes),
        currency: order.currency,
        paymentProvider: order.payment_provider,
        checkoutUrl: order.checkout_url,
      })
    }

    try {
      const callbackToken = input.paymentProvider === 'mpesa'
        ? randomBytes(32).toString('hex')
        : null
      if (callbackToken) {
        await storePaymentReference(pool, order.id, null, null, callbackToken)
      }

      const payment = input.paymentProvider === 'mpesa'
        ? await initiateMpesa(order, input.customer.phone, config, callbackToken)
        : await initiateFlutterwave(order, input.customer, config)

      await storePaymentReference(
        pool,
        order.id,
        payment.providerReference,
        payment.checkoutUrl,
        payment.callbackToken
      )

      return response.status(201).json({
        orderReference: order.reference,
        status: order.status,
        totalKes: Number(order.total_kes),
        currency: order.currency,
        paymentProvider: input.paymentProvider,
        checkoutUrl: payment.checkoutUrl,
        customerAction: input.paymentProvider === 'mpesa'
          ? 'Check your phone and approve the M-Pesa prompt.'
          : 'Continue to the secure hosted payment page.',
      })
    } catch (error) {
      await failPendingOrder(pool, order.id)
      throw error
    }
  })

  router.get('/orders/:reference', async (request, response) => {
    const reference = request.params.reference
    if (!/^MOD-[A-F0-9]{14}$/.test(reference)) {
      throw new AppError(404, 'order_not_found', 'Order was not found.')
    }

    const order = await getPublicOrderStatus(pool, reference)
    if (!order) throw new AppError(404, 'order_not_found', 'Order was not found.')

    return response.json({
      order: {
        orderReference: order.reference,
        status: order.status,
        totalKes: Number(order.total_kes),
        currency: order.currency,
        paymentProvider: order.payment_provider,
        checkoutUrl: order.checkout_url,
        expiresAt: order.expires_at,
      },
    })
  })

  return router
}
