import { useEffect, useState } from 'react'
import { getStoreInfo } from '../api'

export default function Contact() {
  const [supportEmail, setSupportEmail] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getStoreInfo()
      .then((storeInfo) => {
        if (active) setSupportEmail(storeInfo.supportEmail || '')
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <section className="info-page">
      <span className="eyebrow">WE ARE HERE TO HELP</span>
      <h1>Contact MODERA.</h1>
      <p className="info-lead">
        Questions about a product, order, or delivery? Get in touch with our
        team.
      </p>
      {supportEmail
        ? <p><a className="info-contact-link" href={`mailto:${supportEmail}`}>{supportEmail}</a></p>
        : <p role={error ? 'alert' : 'status'}>{error || 'Store contact details are being configured.'}</p>}
    </section>
  )
}
