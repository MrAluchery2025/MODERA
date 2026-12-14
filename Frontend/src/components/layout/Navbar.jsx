import { useState } from 'react'
import { Search, Heart, ShoppingBag, Menu, X } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router-dom'

export default function Navbar({ bagCount = 0, wishlistCount = 0 }) {
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="navbar">
      <button
        type="button"
        className="mobile-menu"
        aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={menuOpen}
        aria-controls="primary-navigation"
        onClick={() => setMenuOpen((open) => !open)}
      >
        {menuOpen ? <X size={23} /> : <Menu size={23} />}
      </button>

      <Link to="/" className="brand-logo">
        MODERA<span>.</span>
      </Link>

      <nav
        className={`nav-links${menuOpen ? ' is-open' : ''}`}
        id="primary-navigation"
      >
      <NavLink to="/" end onClick={() => setMenuOpen(false)}>HOME</NavLink>
      <NavLink to="/shop" onClick={() => setMenuOpen(false)}>SHOP</NavLink>
      <NavLink to="/collections" onClick={() => setMenuOpen(false)}>COLLECTIONS</NavLink>
      <NavLink to="/our-story" onClick={() => setMenuOpen(false)}>OUR STORY</NavLink>
      </nav>

      <div className="nav-actions">
        <button
          type="button"
          aria-label="Search products"
          onClick={() => {
            setMenuOpen(false)
            navigate('/shop?focus=search')
          }}
        >
          <Search />
        </button>
        <button
          type="button"
          aria-label={`Wishlist, ${wishlistCount} saved items`}
          onClick={() => {
            setMenuOpen(false)
            navigate('/wishlist')
          }}
        >
          <Heart />
        </button>

        <button
          type="button"
          className="bag-button"
          aria-label={`Shopping bag, ${bagCount} items`}
          onClick={() => {
            setMenuOpen(false)
            navigate('/cart')
          }}
        >
          <ShoppingBag />
          <span className="cart-count">{bagCount}</span>
        </button>
      </div>
    </header>
  )
}


