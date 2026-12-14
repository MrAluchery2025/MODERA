import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getProducts } from '../../api'
import ProductGrid from '../products/ProductGrid'

export default function FeaturedProducts({ favoriteIds, onToggleFavorite }) {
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

  return (
    <section className="featured-section" id="featured">
      <div className="featured-heading">
        <div>
          <span className="eyebrow">THE MODERA EDIT</span>
          <h2>Considered pieces.<br /><em>Timeless living.</em></h2>
        </div>

        <p className="featured-intro">
          Discover thoughtfully selected pieces that bring
          together refined design, everyday comfort and
          lasting character.
        </p>
      </div>

      {loading && <p role="status">Loading the collection...</p>}
      {!loading && error && <p role="alert">{error}</p>}
      {!loading && !error && products.length === 0 && (
        <p role="status">There are no products available at the moment.</p>
      )}
      {!loading && !error && products.length > 0 && (
        <ProductGrid
          products={products.slice(0, 4)}
          favoriteIds={favoriteIds}
          onToggleFavorite={onToggleFavorite}
        />
      )}

      <div className="featured-bottom">
        <span>DESIGNED TO MAKE EVERYDAY LIVING SPECIAL.</span>
        <Link to="/collections">
          EXPLORE ALL COLLECTIONS <ArrowRight size={17} />
        </Link>
      </div>
    </section>
  )
}
