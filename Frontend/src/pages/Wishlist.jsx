import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getProducts } from '../api'
import ProductGrid from '../components/products/ProductGrid'

export default function Wishlist({ favoriteIds, onToggleFavorite }) {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getProducts()
      .then(({ products: loadedProducts }) => {
        if (active) setProducts(loadedProducts)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const savedProducts = products.filter((product) => favoriteIds.includes(product.id))

  return (
    <section className="shop-page">
      <div className="shop-heading">
        <span className="eyebrow">YOUR SAVED PIECES</span>
        <h1>Wishlist.</h1>
      </div>
      {loading && <p className="shop-message" role="status">Loading your wishlist...</p>}
      {!loading && error && <p className="shop-message" role="alert">{error}</p>}
      {!loading && !error && savedProducts.length === 0 && (
        <div className="shop-message">
          <p>Your wishlist is empty.</p>
          <Link to="/shop" className="text-link">EXPLORE THE COLLECTION</Link>
        </div>
      )}
      {!loading && !error && savedProducts.length > 0 && (
        <ProductGrid
          products={savedProducts}
          favoriteIds={favoriteIds}
          onToggleFavorite={onToggleFavorite}
        />
      )}
    </section>
  )
}
