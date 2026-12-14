import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Heart, Minus, Plus, ShoppingBag, Truck } from 'lucide-react'
import { getProduct } from '../api'

export default function ProductDetails({ addToBag, isWishlisted, onToggleWishlist }) {
  const { id } = useParams()
  const [productResult, setProductResult] = useState(null)
  const [quantityState, setQuantityState] = useState({ productId: null, value: 1 })
  const [addedProductId, setAddedProductId] = useState(null)

  useEffect(() => {
    let active = true
    getProduct(id)
      .then(({ product: loadedProduct }) => {
        if (active) setProductResult({ productId: id, product: loadedProduct })
      })
      .catch((requestError) => {
        if (active) setProductResult({ productId: id, error: requestError.message })
      })

    return () => {
      active = false
    }
  }, [id])

  const loading = !productResult || productResult.productId !== id
  const product = loading ? null : productResult.product
  const error = loading ? '' : productResult.error
  const quantity = quantityState.productId === id ? quantityState.value : 1
  const added = addedProductId === id

  if (loading) {
    return <section className="product-not-found" role="status">Loading product...</section>
  }

  if (!product) {
    return (
      <section className="product-not-found">
        <h1>{error || 'Product not found.'}</h1>
        <Link to="/">Return to the homepage</Link>
      </section>
    )
  }

  const wishlisted = isWishlisted(product.id)
  const handleAddToBag = () => {
    addToBag(product, quantity)
    setAddedProductId(id)
  }

  return (
    <section className="product-details-page">
      <div className="product-breadcrumb">
        <Link to="/">HOME</Link>
        <span>/</span>
        <span>{product.category}</span>
        <span>/</span>
        <span>{product.name.toUpperCase()}</span>
      </div>

      <div className="product-details-layout">
        <div className="product-details-image">
          <img src={product.image} alt={product.name} />
          {product.tag && <span className="product-tag">{product.tag}</span>}
        </div>

        <div className="product-details-info">
          <span className="eyebrow">{product.category}</span>
          <h1>{product.name}</h1>

          <p className="details-price">
            KSh {product.price.toLocaleString('en-KE')}
          </p>
          <button
            type="button"
            className="details-wishlist-button"
            aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            aria-pressed={wishlisted}
            onClick={() => onToggleWishlist(product.id)}
          >
            <Heart size={17} fill={wishlisted ? 'currentColor' : 'none'} />
            {wishlisted ? 'SAVED TO WISHLIST' : 'SAVE TO WISHLIST'}
          </button>

          <div className="details-divider" />

          <p className="details-description">{product.description}</p>

          <h3 className="details-subheading">PRODUCT DETAILS</h3>
          <ul className="details-list">
            {product.details.map((detail) => (
              <li key={detail}>{detail}</li>
            ))}
          </ul>

          <div className="quantity-label">QUANTITY</div>
          <div className="quantity-selector">
            <button
              aria-label="Decrease quantity"
              onClick={() => setQuantityState({ productId: id, value: Math.max(1, quantity - 1) })}
            >
              <Minus size={15} />
            </button>

            <span>{quantity}</span>

            <button
              aria-label="Increase quantity"
              disabled={quantity >= product.stockQuantity}
              onClick={() => setQuantityState({ productId: id, value: Math.min(product.stockQuantity, quantity + 1) })}
            >
              <Plus size={15} />
            </button>
          </div>

          <button
            className="add-to-bag-button"
            onClick={handleAddToBag}
            disabled={product.stockQuantity < quantity}
          >
            <ShoppingBag size={18} />
            {product.stockQuantity < 1
              ? 'OUT OF STOCK'
              : added
                ? 'ADDED TO BAG'
                : 'ADD TO BAG'}
            <ArrowRight size={17} />
          </button>
          <p className="stock-status" aria-live="polite">
            {product.stockQuantity > 0
              ? `${product.stockQuantity} available`
              : 'This item is currently unavailable.'}
          </p>

          <div className="delivery-note">
            <Truck size={19} />
            <span>Complimentary delivery on qualifying orders.</span>
          </div>

          <Link to="/" className="back-to-shop">
            <ArrowLeft size={16} /> CONTINUE EXPLORING
          </Link>
        </div>
      </div>
    </section>
  )
}
