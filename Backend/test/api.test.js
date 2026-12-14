import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { createApp } from '../src/app.js'

const config = {
  nodeEnv: 'test',
  frontendUrl: 'http://localhost:5173',
  kenyaShippingFeeKes: 500,
  internationalShippingFeeKes: 3000,
  mpesaConsumerKey: '',
  mpesaConsumerSecret: '',
  mpesaShortcode: '',
  mpesaPasskey: '',
  flutterwaveSecretKey: '',
  flutterwaveWebhookHash: '',
  adminApiKey: '',
}

async function withServer(pool, run) {
  const server = createApp(pool, config).listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    await run(`http://127.0.0.1:${server.address().port}`)
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve())
    })
  }
}

test('health endpoint confirms database connectivity without exposing configuration', async () => {
  await withServer(
    { query: async () => ({ rows: [{ '?column?': 1 }] }) },
    async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/health`)
      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), { status: 'ok' })
    }
  )
})

test('product endpoint converts database prices into the storefront shape', async () => {
  await withServer(
    {
      query: async () => ({
        rows: [{
          id: 8,
          name: 'Test Chair',
          category: 'LIVING ROOM',
          price_kes: '42000',
          tag: '',
          image: '/chair.jpg',
          description: 'A test item.',
          details: ['Solid wood'],
          stock_quantity: '4',
        }],
      }),
    },
    async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/products`)
      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), {
        products: [{
          id: 8,
          name: 'Test Chair',
          category: 'LIVING ROOM',
          price: 42000,
          tag: '',
          image: '/chair.jpg',
          description: 'A test item.',
          details: ['Solid wood'],
          stockQuantity: 4,
        }],
      })
    }
  )
})

test('checkout rejects malformed requests before touching inventory', async () => {
  let databaseTouched = false
  await withServer(
    {
      query: async () => {
        databaseTouched = true
        throw new Error('Checkout should reject before database access.')
      },
      connect: async () => {
        databaseTouched = true
        throw new Error('Checkout should reject before database access.')
      },
    },
    async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'not-a-uuid',
        },
        body: JSON.stringify({ items: [] }),
      })
      assert.equal(response.status, 400)
      assert.equal((await response.json()).error.code, 'invalid_checkout')
      assert.equal(databaseTouched, false)
    }
  )
})
