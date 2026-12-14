import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <section className="info-page">
      <span className="eyebrow">404 - PAGE NOT FOUND</span>
      <h1>This page is not here.</h1>
      <p className="info-lead">
        The page may have moved, or the address may be incorrect.
      </p>
      <Link to="/shop" className="text-link">CONTINUE TO THE SHOP</Link>
    </section>
  )
}
