import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import categories from '../data/categories'

export default function Collections() {
  return (
    <section className="collections-page">
      <div className="shop-heading">
        <span className="eyebrow">EXPLORE OUR WORLD</span>
        <h1>Collections.</h1>
        <p>Browse pieces by room and find the right fit for your home.</p>
      </div>

      <div className="category-grid">
        {categories.map((category) => (
          <Link
            to={`/shop?category=${encodeURIComponent(category.filter)}`}
            className="category-card"
            key={category.number}
          >
            <img src={category.image} alt={category.name} loading="lazy" />
            <div className="category-overlay">
              <span>{category.number}</span>
              <h2>{category.name}</h2>
              <ArrowUpRight size={21} />
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
