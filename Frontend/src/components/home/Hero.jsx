import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function Hero() {
  return (
    <section className="hero" id="home">
      <div className="hero-content">
        <span className="eyebrow">THE ART OF MODERN LIVING</span>

        <h1>
          Elevate Your
          <br />
          Living <em>Space.</em>
        </h1>

        <p>
          Thoughtfully curated furniture and timeless pieces
          designed to bring comfort, character and elegance
          into every corner of your home.
        </p>

        <div className="hero-actions">
          <Link to="/collections" className="primary-button">
            EXPLORE COLLECTION <ArrowRight size={17} />
          </Link>
          <Link to="/our-story" className="text-link">OUR PHILOSOPHY</Link>
        </div>

        <div className="hero-index">
          <span>01</span>
          <span className="index-line"></span>
          <span>04</span>
          <span className="index-caption">CURATED LIVING</span>
        </div>
      </div>

      <div className="hero-image">
        <img
          src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1800&q=90"
          alt="Elegant contemporary living room with carefully curated furniture"
        />
        <div className="image-caption">
          <span>THE MODERN HOME</span>
          <span>COLLECTION No. 01</span>
        </div>
      </div>
    </section>
  )
}
