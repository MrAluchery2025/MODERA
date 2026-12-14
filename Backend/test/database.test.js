import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import test from 'node:test'
import products from '../../Frontend/src/data/products.js'
import {
  completePayment,
  createPendingOrder,
  getPublicOrderStatus,
} from '../src/services/orders.js'

const schema = await readFile(
  fileURLToPath(new URL('../db/schema.sql', import.meta.url)),
  'utf8'
)

async function createDatabase() {
  const database = new PGlite()
  await database.exec(schema)
  for (const product of products) {
    await database.query(
      `INSERT INTO products
        (id, name, category, price_kes, tag, image, description, details, stock_quantity)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        product.id,
        product.name,
        product.category,
        product.price,
        product.tag || '',
        product.image,
        product.description,
        JSON.stringify(product.details),
        5,
      ]
    )
  }

  const pool = {
    query: (sql, values) => database.query(sql, values),
    connect: async () => ({
      query: (sql, values) => database.query(sql, values),
      release() {},
    }),
  }

  return { database, pool }
}

const config = {
  kenyaShippingFeeKes: 500,
  internationalShippingFeeKes: 3000,
}

const checkout = {
  customer: {
    name: 'Test Customer',
    email: 'customer@example.com',
    phone: '0712345678',
  },
  shipping: {
    address: '1 Market Street',
    city: 'Nairobi',
    region: '',
    postalCode: '',
    country: 'Kenya',
  },
  items: [{ productId: 1, quantity: 2 }],
}

test('checkout uses database prices and reserves stock exactly once', async (context) => {
  const { database, pool } = await createDatabase()
  context.after(() => database.close())

  const order = await createPendingOrder(
    pool,
    {
      ...checkout,
      items: [{ productId: 1, quantity: 2, price: 1 }],
    },
    'mpesa',
    '11111111-1111-4111-8111-111111111111',
    config
  )

  assert.equal(order.total_kes, 57500)
  assert.equal((await pool.query('SELECT stock_quantity FROM products WHERE id = 1')).rows[0].stock_quantity, 3)

  const retry = await createPendingOrder(
    pool,
    checkout,
    'mpesa',
    '11111111-1111-4111-8111-111111111111',
    config
  )
  assert.equal(retry.reused, true)
  assert.equal((await pool.query('SELECT stock_quantity FROM products WHERE id = 1')).rows[0].stock_quantity, 3)

  assert.equal(
    await completePayment(pool, order.reference, 57500, 'KES', 'receipt-1'),
    true
  )
  assert.equal(
    (await getPublicOrderStatus(pool, order.reference)).status,
    'paid'
  )
})

test('out-of-stock checkout does not create an order or change inventory', async (context) => {
  const { database, pool } = await createDatabase()
  context.after(() => database.close())

  await assert.rejects(
    createPendingOrder(
      pool,
      { ...checkout, items: [{ productId: 1, quantity: 6 }] },
      'mpesa',
      '33333333-3333-4333-8333-333333333333',
      config
    ),
    (error) => error.code === 'out_of_stock'
  )

  assert.equal((await pool.query('SELECT COUNT(*)::integer AS count FROM orders')).rows[0].count, 0)
  assert.equal((await pool.query('SELECT stock_quantity FROM products WHERE id = 1')).rows[0].stock_quantity, 5)
})

test('expired orders release stock and late payments require review', async (context) => {
  const { database, pool } = await createDatabase()
  context.after(() => database.close())

  const order = await createPendingOrder(
    pool,
    checkout,
    'mpesa',
    '22222222-2222-4222-8222-222222222222',
    config
  )
  await pool.query(
    `UPDATE orders SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = $1`,
    [order.id]
  )

  assert.equal((await getPublicOrderStatus(pool, order.reference)).status, 'expired')
  assert.equal((await pool.query('SELECT stock_quantity FROM products WHERE id = 1')).rows[0].stock_quantity, 5)

  assert.equal(
    await completePayment(pool, order.reference, 57500, 'KES', 'late-receipt'),
    true
  )
  assert.equal((await getPublicOrderStatus(pool, order.reference)).status, 'paid_review')
  assert.equal((await pool.query('SELECT stock_quantity FROM products WHERE id = 1')).rows[0].stock_quantity, 5)
})
