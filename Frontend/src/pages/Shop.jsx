import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getProducts } from '../api'
import ProductGrid from '../components/products/ProductGrid'

export default function Shop({ favoriteIds, onToggleFavorite }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const category = searchParams.get('category') || ''
  const search = searchParams.get('q') || ''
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

  const visibleProducts = useMemo(() => {
    const term = search.trim().toLowerCase()
    return products.filter((product) => {
      const matchesCategory = !category || product.category === category
      const matchesSearch = !term || [
        product.name,
        product.category,
        product.description,
      ].some((value) => value.toLowerCase().includes(term))
      return matchesCategory && matchesSearch
    })
  }, [products, category, search])

  const updateQuery = (key, value) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    setSearchParams(next)
  }

  return (
    <section className="shop-page">
      <div className="shop-heading">
        <span className="eyebrow">THE MODERA COLLECTION</span>
        <h1>{category ? category.replace(/\b\w/g, (letter) => letter.toUpperCase()) : 'Shop all.'}</h1>
        <p>Furniture and considered pieces for modern living.</p>
      </div>

      <div className="shop-filters">
        <label>
          Search products
          <input
            type="search"
            value={search}
            autoFocus={searchParams.get('focus') === 'search'}
            onChange={(event) => updateQuery('q', event.target.value)}
            placeholder="Search the collection"
          />
        </label>
        <label>
          Category
          <select
            value={category}
            onChange={(event) => updateQuery('category', event.target.value)}
          >
            <option value="">All categories</option>
            <option value="LIVING ROOM">Living Room</option>
            <option value="DINING ROOM">Dining Room</option>
            <option value="BEDROOM">Bedroom</option>
            <option value="HOME OFFICE">Home Office</option>
            <option value="FURNITURE">Furniture</option>
          </select>
        </label>
      </div>

      {loading && <p className="shop-message" role="status">Loading products...</p>}
      {!loading && error && <p className="shop-message" role="alert">{error}</p>}
      {!loading && !error && visibleProducts.length === 0 && (
        <p className="shop-message" role="status">No products match this selection.</p>
      )}
      {!loading && !error && visibleProducts.length > 0 && (
        <ProductGrid
          products={visibleProducts}
          favoriteIds={favoriteIds}
          onToggleFavorite={onToggleFavorite}
        />
      )}
    </section>
  )
}
