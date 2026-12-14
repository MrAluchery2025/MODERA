import { Link } from 'react-router-dom'

export default function ShippingReturns() {
  return (
    <section className="info-page">
      <span className="eyebrow">DELIVERY & CARE</span>
      <h1>Shipping & Returns.</h1>
      <p className="info-lead">
        Delivery charges are calculated from your address before payment.
      </p>
      <p>
        Delivery coverage, timelines, and return eligibility vary by
        destination and need to be confirmed before ordering. Contact MODERA
        with questions about a specific delivery or return.
      </p>
      <Link to="/contact" className="text-link">CONTACT THE STORE</Link>
    </section>
  )
}
