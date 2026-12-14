import catalog from './data/products'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')
let apiAvailablePromise

async function request(path, options) {
  const response = await fetch(`${API_BASE_URL}${path}`, options)
  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(
      payload?.error?.message || `The store API returned HTTP ${response.status}.`
    )
  }

  return payload
}

export function getProducts() {
  return getApiAvailability().then((available) => {
    if (!available && import.meta.env.DEV) {
      return {
        previewMode: true,
        products: catalog.map((product) => ({ ...product, stockQuantity: 5 })),
      }
    }
    return request('/products')
  })
}

export function getProduct(id) {
  return getApiAvailability().then((available) => {
    if (!available && import.meta.env.DEV) {
      const product = catalog.find((item) => item.id === Number(id))
      if (!product) throw new Error('Product was not found.')
      return { previewMode: true, product: { ...product, stockQuantity: 5 } }
    }
    return request(`/products/${encodeURIComponent(id)}`)
  })
}

export function getStoreHealth() {
  return getApiAvailability().then((available) => {
    if (!available) throw new Error('Store API is not connected.')
    return { status: 'ok' }
  })
}

export function refreshStoreAvailability() {
  apiAvailablePromise = null
  return getApiAvailability()
}

export function getCheckoutOptions() {
  return getApiAvailability().then((available) => {
    if (!available && import.meta.env.DEV) {
      return null
    }
    return request('/checkout/options')
  })
}

export function getStoreInfo() {
  return getApiAvailability().then((available) => {
    if (!available && import.meta.env.DEV) {
      throw new Error('Contact details require the store API.')
    }
    return request('/store-info')
  })
}

function getApiAvailability() {
  if (!apiAvailablePromise) {
    apiAvailablePromise = request('/health')
      .then(() => true)
      .catch(() => false)
  }
  return apiAvailablePromise
}

export function createCheckout(checkout, idempotencyKey) {
  return request('/checkout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify(checkout),
  })
}

export function getOrderStatus(reference) {
  return request(`/checkout/orders/${encodeURIComponent(reference)}`)
}
