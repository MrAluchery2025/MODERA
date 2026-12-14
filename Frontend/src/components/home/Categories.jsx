import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import categories from '../../data/categories'

export default function Categories() {
  return (
    <section className="categories-section" id="categories">
      <div className="section-heading">
        <div>
          <span className="eyebrow">EXPLORE OUR WORLD</span>
          <h2>Shop by <em>Category.</em></h2>
        </div>
        <Link to="/collections" className="view-all">
          VIEW ALL COLLECTIONS <ArrowUpRight size={17} />
        </Link>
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
              <h3>{category.name}</h3>
              <ArrowUpRight size={21} />
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
