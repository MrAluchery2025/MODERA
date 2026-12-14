import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-main">
        <div>
          <Link to="/" className="footer-logo">MODERA<span>.</span></Link>
          <p>Spaces. Objects. Living.</p>
          <p className="footer-description">
            Thoughtfully curated furniture for modern living.
          </p>
        </div>

        <div className="footer-column">
          <h4>EXPLORE</h4>
          <Link to="/shop">Shop all</Link>
          <Link to="/shop?category=LIVING%20ROOM">Living room</Link>
          <Link to="/shop?category=BEDROOM">Bedroom</Link>
        </div>

        <div className="footer-column">
          <h4>INFORMATION</h4>
          <Link to="/our-story">Our story</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/shipping-returns">Shipping & returns</Link>
          <Link to="/privacy">Privacy</Link>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© 2026 MODERA. ALL RIGHTS RESERVED.</span>
        <span>DESIGNED FOR MODERN LIVING.</span>
      </div>
    </footer>
  )
}
