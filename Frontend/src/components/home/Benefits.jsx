import { Truck, ShieldCheck, Headphones, RefreshCw } from 'lucide-react'

const benefits = [
  {
    icon: Truck,
    title: 'COMPLIMENTARY DELIVERY',
    description: 'On qualifying orders',
  },
  {
    icon: ShieldCheck,
    title: 'QUALITY CRAFTSMANSHIP',
    description: 'Made to last, designed to inspire',
  },
  {
    icon: Headphones,
    title: 'PERSONAL ASSISTANCE',
    description: 'Here to help you find your style',
  },
  {
    icon: RefreshCw,
    title: 'EASY RETURNS',
    description: 'A considered shopping experience',
  },
]

export default function Benefits() {
  return (
    <section className="benefits" id="about">
      {benefits.map(({ icon: Icon, title, description }) => (
        <div className="benefit-item" key={title}>
          <Icon size={25} strokeWidth={1.4} />
          <div>
            <h3>{title}</h3>
            <p>{description}</p>
          </div>
        </div>
      ))}
    </section>
  )
}
