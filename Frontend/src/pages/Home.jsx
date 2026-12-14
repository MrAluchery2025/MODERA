import Hero from '../components/home/Hero'
import Benefits from '../components/home/Benefits'
import FeaturedProducts from '../components/home/FeaturedProducts'
import Categories from '../components/home/Categories'
import Footer from '../components/layout/Footer'

export default function Home({ favoriteIds, onToggleFavorite }) {
  return (
    <>
      <Hero />
      <Benefits />
      <FeaturedProducts
        favoriteIds={favoriteIds}
        onToggleFavorite={onToggleFavorite}
      />
      <Categories />
      <Footer />
    </>
  )
}
