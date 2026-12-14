import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { AppError } from '../errors.js'

const RESERVATION_MINUTES = 15

export function getShippingFee(country, config) {
  const isKenya = ['KE', 'KENYA'].includes(country.trim().toUpperCase())
  const fee = isKenya
    ? config.kenyaShippingFeeKes
    : config.internationalShippingFeeKes

  if (fee === undefined) {
    throw new AppError(
      503,
      'shipping_not_configured',
      'Checkout is temporarily unavailable while delivery rates are being configured.'
    )
  }

  return fee
}

export function normalizeKenyanPhone(phone) {
  const digits = phone.replace(/[\s()+-]/g, '')
  if (/^0[17]\d{8}$/.test(digits)) return `254${digits.slice(1)}`
  if (/^254[17]\d{8}$/.test(digits)) return digits
  throw new AppError(400, 'invalid_phone', 'Enter a valid Kenyan mobile number, such as 0712345678.')
}

export function hashCallbackToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

export async function releaseExpiredOrders(pool) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query(
      `SELECT id
       FROM orders
       WHERE status = 'pending_payment' AND expires_at <= NOW()
       FOR UPDATE SKIP LOCKED`
    )

    for (const { id } of rows) {
      await client.query(
        `UPDATE products AS product
         SET stock_quantity = product.stock_quantity + item.quantity,
             updated_at = NOW()
         FROM order_items AS item
         WHERE item.order_id = $1 AND product.id = item.product_id`,
        [id]
      )
      await client.query(
        `UPDATE orders
         SET status = 'expired', updated_at = NOW()
         WHERE id = $1 AND status = 'pending_payment'`,
        [id]
      )
    }

    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function createPendingOrder(pool, input, provider, idempotencyKey, config) {
  const shippingKes = getShippingFee(input.shipping.country, config)
  await releaseExpiredOrders(pool)

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const existing = await client.query(
      `SELECT id, reference, status, payment_provider, checkout_url,
              total_kes, currency, provider_reference
       FROM orders
       WHERE idempotency_key = $1`,
      [idempotencyKey]
    )
    if (existing.rowCount) {
      const order = existing.rows[0]
      if (order.payment_provider !== provider) {
        throw new AppError(409, 'checkout_already_started', 'This checkout was already started with another payment method.')
      }
      await client.query('COMMIT')
      return { ...order, reused: true }
    }

    const quantities = new Map()
    for (const item of input.items) {
      quantities.set(item.productId, (quantities.get(item.productId) || 0) + item.quantity)
    }
    const productIds = [...quantities.keys()].sort((a, b) => a - b)
    const { rows: products } = await client.query(
      `SELECT id, name, price_kes, stock_quantity
       FROM products
       WHERE id = ANY($1::integer[]) AND is_active = TRUE
       ORDER BY id
       FOR UPDATE`,
      [productIds]
    )

    if (products.length !== productIds.length) {
      throw new AppError(400, 'invalid_product', 'One or more selected products are unavailable.')
    }

    let subtotalKes = 0
    for (const product of products) {
      const quantity = quantities.get(product.id)
      if (product.stock_quantity < quantity) {
        throw new AppError(409, 'out_of_stock', `${product.name} does not have enough stock for this order.`)
      }
      subtotalKes += product.price_kes * quantity
      if (!Number.isSafeInteger(subtotalKes)) {
        throw new AppError(400, 'order_total_invalid', 'The order total is too large.')
      }
    }

    const totalKes = subtotalKes + shippingKes
    const id = randomUUID()
    const reference = `MOD-${randomBytes(7).toString('hex').toUpperCase()}`
    const { rows: [order] } = await client.query(
      `INSERT INTO orders
        (id, reference, idempotency_key, status, payment_provider,
         customer_name, customer_email, customer_phone, shipping_address,
         subtotal_kes, shipping_kes, total_kes, expires_at)
       VALUES
        ($1, $2, $3, 'pending_payment', $4, $5, $6, $7, $8, $9, $10, $11,
         NOW() + INTERVAL '${RESERVATION_MINUTES} minutes')
       RETURNING id, reference, status, payment_provider, total_kes, currency, expires_at`,
      [
        id,
        reference,
        idempotencyKey,
        provider,
        input.customer.name,
        input.customer.email,
        input.customer.phone,
        JSON.stringify(input.shipping),
        subtotalKes,
        shippingKes,
        totalKes,
      ]
    )

    for (const product of products) {
      const quantity = quantities.get(product.id)
      await client.query(
        `UPDATE products
         SET stock_quantity = stock_quantity - $1, updated_at = NOW()
         WHERE id = $2`,
        [quantity, product.id]
      )
      await client.query(
        `INSERT INTO order_items
          (order_id, product_id, product_name, quantity, unit_price_kes, line_total_kes)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, product.id, product.name, quantity, product.price_kes, product.price_kes * quantity]
      )
    }

    await client.query('COMMIT')
    return order
  } catch (error) {
    await client.query('ROLLBACK')
    if (error.code === '23505') {
      throw new AppError(409, 'checkout_conflict', 'This checkout is already being processed. Please check your order status.')
    }
    throw error
  } finally {
    client.release()
  }
}

export async function storePaymentReference(pool, orderId, providerReference, checkoutUrl = null, callbackToken = null) {
  const callbackHash = callbackToken ? hashCallbackToken(callbackToken) : null
  await pool.query(
    `UPDATE orders
     SET provider_reference = $2, checkout_url = $3,
         callback_token_hash = $4, updated_at = NOW()
     WHERE id = $1 AND status = 'pending_payment'`,
    [orderId, providerReference, checkoutUrl, callbackHash]
  )
}

export async function failPendingOrder(pool, orderId) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await client.query(
      `UPDATE orders
       SET status = 'failed', updated_at = NOW()
       WHERE id = $1 AND status = 'pending_payment'
       RETURNING id`,
      [orderId]
    )
    if (result.rowCount) {
      await client.query(
        `UPDATE products AS product
         SET stock_quantity = product.stock_quantity + item.quantity,
             updated_at = NOW()
         FROM order_items AS item
         WHERE item.order_id = $1 AND product.id = item.product_id`,
        [orderId]
      )
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function completePayment(pool, reference, amountKes, currency, providerReference) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows: [order] } = await client.query(
      `SELECT id, status, total_kes, currency
       FROM orders
       WHERE reference = $1
       FOR UPDATE`,
      [reference]
    )
    if (!order) {
      await client.query('ROLLBACK')
      return false
    }

    const amountMatches = Number(order.total_kes) === Number(amountKes)
    const currencyMatches = order.currency.trim() === currency.toUpperCase()
    if (!amountMatches || !currencyMatches) {
      await client.query('ROLLBACK')
      return false
    }

    if (order.status === 'pending_payment') {
      await client.query(
        `UPDATE orders
         SET status = 'paid', provider_reference = COALESCE($2, provider_reference),
             updated_at = NOW()
         WHERE id = $1`,
        [order.id, providerReference]
      )
    } else if (order.status === 'expired' || order.status === 'failed') {
      await client.query(
        `UPDATE orders
         SET status = 'paid_review', provider_reference = COALESCE($2, provider_reference),
             updated_at = NOW()
         WHERE id = $1`,
        [order.id, providerReference]
      )
    }

    await client.query('COMMIT')
    return ['pending_payment', 'paid', 'paid_review', 'expired', 'failed'].includes(order.status)
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function getPublicOrderStatus(pool, reference) {
  await releaseExpiredOrders(pool)
  const { rows: [order] } = await pool.query(
    `SELECT reference, status, total_kes, currency, payment_provider,
            checkout_url, expires_at
     FROM orders
     WHERE reference = $1`,
    [reference]
  )
  return order || null
}
