import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import {
  createCheckout,
  getCheckoutOptions,
  getOrderStatus,
  getProducts,
  refreshStoreAvailability,
} from '../api'

export default function Cart({ items, updateQuantity, removeItem, clearCart }) {
  const [searchParams] = useSearchParams()
  const urlOrderReference = searchParams.get('order')
  const [activeOrderReference, setActiveOrderReference] = useState(() => urlOrderReference)
  const [catalog, setCatalog] = useState(null)
  const [catalogError, setCatalogError] = useState('')
  const [checkoutOptions, setCheckoutOptions] = useState(null)
  const [checkoutOptionsLoaded, setCheckoutOptionsLoaded] = useState(false)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [retryingConnection, setRetryingConnection] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('mpesa')
  const [customer, setCustomer] = useState({ name: '', email: '', phone: '' })
  const [shipping, setShipping] = useState({
    address: '',
    city: '',
    region: '',
    postalCode: '',
    country: 'Kenya',
  })

  useEffect(() => {
    let active = true
    getProducts()
      .then(({ products }) => {
        if (active) setCatalog(products)
      })
      .catch((error) => {
        if (active) setCatalogError(error.message)
      })

    getCheckoutOptions()
      .then((options) => {
        if (active) setCheckoutOptions(options)
      })
      .catch((error) => {
        if (active) setFormError(error.message)
      })
      .finally(() => {
        if (active) setCheckoutOptionsLoaded(true)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!activeOrderReference) return undefined

    let active = true
    let timer
    const checkPayment = async () => {
      try {
        const { order } = await getOrderStatus(activeOrderReference)
        if (!active) return

        if (order.status === 'paid') {
          setNotice(`Payment received for order ${order.orderReference}.`)
          setActiveOrderReference(null)
          clearCart()
          return
        }
        if (order.status === 'paid_review') {
          setNotice(`Payment for ${order.orderReference} needs confirmation. Please contact the store before placing another order.`)
          setActiveOrderReference(null)
          return
        }
        if (order.status === 'failed' || order.status === 'expired') {
          setFormError('Payment was not completed. Your items are still in the bag; please try again.')
          setActiveOrderReference(null)
          return
        }

        setNotice(`Order ${order.orderReference} is awaiting payment confirmation.`)
        timer = window.setTimeout(checkPayment, 4000)
      } catch (error) {
        if (!active) return
        setFormError(`Could not check payment status: ${error.message}`)
        timer = window.setTimeout(checkPayment, 8000)
      }
    }

    checkPayment()
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [activeOrderReference, clearCart])

  const catalogById = useMemo(
    () => new Map((catalog || []).map((product) => [product.id, product])),
    [catalog]
  )
  const displayItems = items.map((item) => ({
    ...(catalogById.get(item.id) || item),
    quantity: item.quantity,
  }))
  const subtotal = displayItems.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  )

  const formatPrice = (amount) => `KSh ${amount.toLocaleString('en-KE')}`
  const isKenya = ['KE', 'KENYA'].includes(shipping.country.trim().toUpperCase())
  const shippingFee = !shipping.country.trim()
    ? null
    : isKenya
      ? checkoutOptions?.shippingFeesKes.kenya ?? null
      : checkoutOptions?.shippingFeesKes.international ?? null
  const estimatedTotal = shippingFee === null ? null : subtotal + shippingFee
  const paymentConfigured = checkoutOptions && (
    (paymentMethod === 'mpesa' && isKenya && checkoutOptions.paymentMethods.mpesa) ||
    (paymentMethod === 'flutterwave' && checkoutOptions.paymentMethods.flutterwave)
  )
  const canCheckout = items.length > 0 &&
    !submitting &&
    !catalogError &&
    catalog !== null &&
    checkoutOptions?.shippingConfigured &&
    paymentConfigured

  const handleCheckout = async (event) => {
    event.preventDefault()
    setFormError('')
    setNotice('')
    setSubmitting(true)

    try {
      const result = await createCheckout({
        customer,
        shipping,
        items: items.map((item) => ({
          productId: item.id,
          quantity: item.quantity,
        })),
        paymentProvider: paymentMethod,
      }, crypto.randomUUID())

      setActiveOrderReference(result.orderReference)
      setNotice(`${result.customerAction || 'Starting secure checkout.'} Total: ${formatPrice(result.totalKes)}.`)
      if (result.checkoutUrl) window.location.assign(result.checkoutUrl)
    } catch (error) {
      setFormError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  const retryCheckoutConnection = async () => {
    setRetryingConnection(true)
    setFormError('')

    try {
      const available = await refreshStoreAvailability()
      if (!available) {
        throw new Error('The store API is still unavailable. Start it and try again.')
      }

      const [{ products }, options] = await Promise.all([
        getProducts(),
        getCheckoutOptions(),
      ])
      setCatalog(products)
      setCatalogError('')
      setCheckoutOptions(options)
    } catch (error) {
      setFormError(error.message)
    } finally {
      setRetryingConnection(false)
    }
  }

  if (items.length === 0) {
    return (
      <section className="cart-page">
        <div className="cart-empty">
          <ShoppingBag size={38} strokeWidth={1.2} />
          <span className="eyebrow">YOUR MODERA BAG</span>
          <h1>Your bag is currently empty.</h1>
          <p>Discover considered pieces for your modern living space.</p>
          {notice && <p className="checkout-notice" role="status">{notice}</p>}
          <Link to="/" className="cart-continue-button">
            CONTINUE SHOPPING <ArrowLeft size={16} />
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="cart-page">
      <div className="cart-heading">
        <div>
          <span className="eyebrow">YOUR SELECTION</span>
          <h1>Shopping <em>Bag.</em></h1>
        </div>
        <span className="cart-item-count">
          {items.reduce((total, item) => total + Number(item.quantity || 0), 0)} ITEMS
        </span>
      </div>

      <div className="cart-layout">
        <div className="cart-items">
          {displayItems.map((item) => (
            <article className="cart-item" key={item.id}>
              <Link to={`/products/${item.id}`} className="cart-item-image">
                <img src={item.image} alt={item.name} />
              </Link>

              <div className="cart-item-details">
                <span className="product-category">{item.category}</span>
                <Link to={`/products/${item.id}`} className="cart-item-name">
                  {item.name}
                </Link>
                <p className="cart-item-price">{formatPrice(item.price)}</p>

                <div className="cart-item-controls">
                  <div className="quantity-selector">
                    <button
                      aria-label={`Decrease ${item.name} quantity`}
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                    >
                      <Minus size={14} />
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      aria-label={`Increase ${item.name} quantity`}
                      disabled={item.stockQuantity !== undefined && item.quantity >= item.stockQuantity}
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  <button
                    type="button"
                    className="remove-item-button"
                    onClick={() => removeItem(item.id)}
                  >
                    <Trash2 size={15} /> REMOVE
                  </button>
                </div>
              </div>

              <p className="cart-line-total">
                {formatPrice(item.price * item.quantity)}
              </p>
            </article>
          ))}

          <button className="clear-cart-button" onClick={clearCart}>
            CLEAR SHOPPING BAG
          </button>
        </div>

        <aside className="cart-summary">
          <span className="eyebrow">ORDER SUMMARY</span>
          <h2>Summary.</h2>

          <div className="summary-row">
            <span>Subtotal</span>
            <span>{formatPrice(subtotal)}</span>
          </div>

          <div className="summary-row">
            <span>Delivery</span>
            <span>
              {shippingFee !== null
                ? formatPrice(shippingFee)
                : !shipping.country.trim()
                  ? 'Enter address to calculate'
                  : checkoutOptionsLoaded
                    ? 'Rate unavailable'
                    : 'Loading rate'}
            </span>
          </div>

          <div className="summary-total">
            <span>Estimated total</span>
            <strong>
              {estimatedTotal !== null
                ? formatPrice(estimatedTotal)
                : !shipping.country.trim()
                  ? 'Pending address'
                  : checkoutOptionsLoaded
                    ? 'Rate unavailable'
                    : 'Calculating'}
            </strong>
          </div>

          {catalogError && <p className="checkout-error" role="alert">{catalogError}</p>}
          {formError && <p className="checkout-error" role="alert">{formError}</p>}
          {checkoutOptionsLoaded && !checkoutOptions && (
            <button
              type="button"
              className="checkout-retry-button"
              onClick={retryCheckoutConnection}
              disabled={retryingConnection}
            >
              {retryingConnection ? 'CHECKING STORE…' : 'RETRY CONNECTION'}
            </button>
          )}
          {notice && <p className="checkout-notice" role="status">{notice}</p>}

          <form className="checkout-form" onSubmit={handleCheckout}>
            <h3>Delivery details</h3>
            <label>
              Full name
              <input
                autoComplete="name"
                required
                value={customer.name}
                onChange={(event) => setCustomer({ ...customer, name: event.target.value })}
              />
            </label>
            <label>
              Email
              <input
                type="email"
                autoComplete="email"
                required
                value={customer.email}
                onChange={(event) => setCustomer({ ...customer, email: event.target.value })}
              />
            </label>
            <label>
              Phone
              <input
                type="tel"
                autoComplete="tel"
                required
                value={customer.phone}
                onChange={(event) => setCustomer({ ...customer, phone: event.target.value })}
              />
            </label>
            <label>
              Address
              <input
                autoComplete="street-address"
                required
                value={shipping.address}
                onChange={(event) => setShipping({ ...shipping, address: event.target.value })}
              />
            </label>
            <div className="checkout-form-row">
              <label>
                City
                <input
                  autoComplete="address-level2"
                  required
                  value={shipping.city}
                  onChange={(event) => setShipping({ ...shipping, city: event.target.value })}
                />
              </label>
              <label>
                Region
                <input
                  autoComplete="address-level1"
                  value={shipping.region}
                  onChange={(event) => setShipping({ ...shipping, region: event.target.value })}
                />
              </label>
            </div>
            <div className="checkout-form-row">
              <label>
                Postal code
                <input
                  autoComplete="postal-code"
                  value={shipping.postalCode}
                  onChange={(event) => setShipping({ ...shipping, postalCode: event.target.value })}
                />
              </label>
              <label>
                Country
                <input
                  autoComplete="country-name"
                  required
                  value={shipping.country}
                  onChange={(event) => {
                    const country = event.target.value
                    setShipping({ ...shipping, country })
                    setPaymentMethod(
                      ['KE', 'KENYA'].includes(country.trim().toUpperCase())
                        ? 'mpesa'
                        : 'flutterwave'
                    )
                  }}
                />
              </label>
            </div>
            <label>
              Payment method
              <select
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value)}
              >
                {isKenya && (
                  <option value="mpesa" disabled={!checkoutOptions?.paymentMethods.mpesa}>
                    M-Pesa
                  </option>
                )}
                <option value="flutterwave" disabled={!checkoutOptions?.paymentMethods.flutterwave}>
                  Card (secure checkout)
                </option>
              </select>
            </label>

            {checkoutOptions && !checkoutOptions.shippingConfigured && (
              <p className="checkout-help">
                Checkout is unavailable until delivery rates are configured.
              </p>
            )}
            {checkoutOptions && !checkoutOptions.paymentMethods.mpesa && !checkoutOptions.paymentMethods.flutterwave && (
              <p className="checkout-help">
                Online payments are not configured yet.
              </p>
            )}
            {catalog === null && !catalogError && (
              <p className="checkout-help">Checking current product prices and availability…</p>
            )}
            <button className="checkout-button" type="submit" disabled={!canCheckout}>
              {submitting ? 'STARTING CHECKOUT…' : 'CONTINUE TO PAYMENT'}
            </button>
          </form>

          <p className="checkout-disclaimer">
            Payments are processed by M-Pesa or Flutterwave. The store never handles card numbers.
          </p>

          <Link to="/" className="cart-back-link">
            <ArrowLeft size={15} /> CONTINUE SHOPPING
          </Link>
        </aside>
      </div>
    </section>
  )
}
