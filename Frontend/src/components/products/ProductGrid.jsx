import { ArrowUpRight, Heart } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function ProductGrid({ products, favoriteIds = [], onToggleFavorite }) {
  return (
    <div className="product-grid">
      {products.map((product) => (
        <article className="product-card" key={product.id}>
          <div className="product-image-wrap">
            <Link to={`/products/${product.id}`} className="product-image">
              <img src={product.image} alt={product.name} loading="lazy" />

              {product.stockQuantity === 0
                ? <span className="product-tag">OUT OF STOCK</span>
                : product.tag && <span className="product-tag">{product.tag}</span>}

              <span className="product-view">
                <ArrowUpRight size={19} />
              </span>
            </Link>
            {onToggleFavorite && (
              <button
                type="button"
                className="product-favorite"
                aria-label={`${favoriteIds.includes(product.id) ? 'Remove' : 'Add'} ${product.name} ${favoriteIds.includes(product.id) ? 'from' : 'to'} wishlist`}
                aria-pressed={favoriteIds.includes(product.id)}
                onClick={() => onToggleFavorite(product.id)}
              >
                <Heart
                  size={18}
                  fill={favoriteIds.includes(product.id) ? 'currentColor' : 'none'}
                />
              </button>
            )}
          </div>

          <div className="product-information">
            <div>
              <span className="product-category">{product.category}</span>
              <h3>
                <Link to={`/products/${product.id}`}>{product.name}</Link>
              </h3>
              <p>KSh {product.price.toLocaleString('en-KE')}</p>
            </div>
          </div>
        </article>
      ))}
    </div>
  )
}
