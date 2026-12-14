import assert from 'node:assert/strict'
import test from 'node:test'
import { AppError } from '../src/errors.js'
import {
  getShippingFee,
  hashCallbackToken,
  normalizeKenyanPhone,
} from '../src/services/orders.js'
import { initiateMpesa } from '../src/services/payments.js'

test('Kenyan phone numbers are normalized for Daraja', () => {
  assert.equal(normalizeKenyanPhone('0712 345 678'), '254712345678')
  assert.equal(normalizeKenyanPhone('+254 712 345 678'), '254712345678')
  assert.equal(normalizeKenyanPhone('0112-345-678'), '254112345678')
})

test('invalid phone numbers are rejected', () => {
  assert.throws(
    () => normalizeKenyanPhone('+1 202 555 0144'),
    (error) => error instanceof AppError && error.code === 'invalid_phone'
  )
})

test('shipping prices require configuration for both local and international addresses', () => {
  const shipping = {
    kenyaShippingFeeKes: 500,
    internationalShippingFeeKes: 3000,
  }
  assert.equal(getShippingFee('Kenya', shipping), 500)
  assert.equal(getShippingFee('US', shipping), 3000)
  assert.throws(
    () => getShippingFee('Kenya', {}),
    (error) => error instanceof AppError && error.code === 'shipping_not_configured'
  )
})

test('callback tokens are stored as one-way hashes', () => {
  const firstHash = hashCallbackToken('random-callback-token')
  assert.equal(firstHash, hashCallbackToken('random-callback-token'))
  assert.notEqual(firstHash, 'random-callback-token')
})

test('M-Pesa initiation sends the server total and a secret callback URL', async (context) => {
  const originalFetch = globalThis.fetch
  const requests = []
  context.after(() => {
    globalThis.fetch = originalFetch
  })

  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), options })
    const body = requests.length === 1
      ? { access_token: 'test-access-token' }
      : { ResponseCode: '0', CheckoutRequestID: 'ws_CO_test' }
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const config = {
    mpesaEnv: 'sandbox',
    mpesaConsumerKey: 'consumer-key',
    mpesaConsumerSecret: 'consumer-secret',
    mpesaShortcode: '174379',
    mpesaPasskey: 'passkey',
    mpesaTransactionType: 'CustomerPayBillOnline',
    publicApiUrl: 'https://api.example.com',
    nodeEnv: 'test',
  }
  const payment = await initiateMpesa(
    { reference: 'MOD-0123456789ABCD', total_kes: 4500 },
    '0712345678',
    config,
    'secret-callback-token'
  )

  const requestBody = JSON.parse(requests[1].options.body)
  assert.equal(payment.providerReference, 'ws_CO_test')
  assert.equal(requestBody.Amount, 4500)
  assert.equal(requestBody.PhoneNumber, '254712345678')
  assert.equal(
    requestBody.CallBackURL,
    'https://api.example.com/api/webhooks/mpesa/secret-callback-token'
  )
})
