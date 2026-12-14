import { useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import ProductDetails from './pages/ProductDetails'
import Cart from './pages/Cart'
import Shop from './pages/Shop'
import Collections from './pages/Collections'
import OurStory from './pages/OurStory'
import Contact from './pages/Contact'
import ShippingReturns from './pages/ShippingReturns'
import Wishlist from './pages/Wishlist'
import NotFound from './pages/NotFound'
import PrivacyPolicy from './pages/PrivacyPolicy'
import AnnouncementBar from './components/layout/AnnouncementBar'
import Navbar from './components/layout/Navbar'

function StoreLayout({ bagCount, wishlistCount }) {
  return (
    <>
      <AnnouncementBar />
      <Navbar bagCount={bagCount} wishlistCount={wishlistCount} />
      <main><Outlet /></main>
    </>
  )
}

function AppContent() {
  const [bag, setBag] = useState(() => {
    try {
      const savedBag = localStorage.getItem('modera-shopping-bag')
      const parsedBag = savedBag ? JSON.parse(savedBag) : []
      if (!Array.isArray(parsedBag)) return []
      return parsedBag
        .filter((item) =>
          item &&
          Number.isSafeInteger(Number(item.id)) &&
          Number(item.id) > 0 &&
          Number.isSafeInteger(Number(item.quantity)) &&
          Number(item.quantity) > 0
        )
        .map((item) => ({
          ...item,
          id: Number(item.id),
          quantity: Number(item.quantity),
        }))
    } catch {
      return []
    }
  })
  const [wishlist, setWishlist] = useState(() => {
    try {
      const savedWishlist = localStorage.getItem('modera-wishlist')
      const parsedWishlist = savedWishlist ? JSON.parse(savedWishlist) : []
      return Array.isArray(parsedWishlist)
        ? parsedWishlist.filter((id) => Number.isSafeInteger(id) && id > 0)
        : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem('modera-shopping-bag', JSON.stringify(bag))
  }, [bag])

  useEffect(() => {
    localStorage.setItem('modera-wishlist', JSON.stringify(wishlist))
  }, [wishlist])

  const toggleWishlist = useCallback((productId) => {
    setWishlist((currentWishlist) =>
      currentWishlist.includes(productId)
        ? currentWishlist.filter((id) => id !== productId)
        : [...currentWishlist, productId]
    )
  }, [])

  const addToBag = (product, quantity) => {
    setBag((currentBag) => {
      const existing = currentBag.find((item) => item.id === product.id)

      if (existing) {
        return currentBag.map((item) =>
          item.id === product.id
            ? { ...item, quantity: Number(item.quantity || 0) + quantity }
            : item
        )
      }

      return [...currentBag, { ...product, quantity }]
    })
  }

  const updateQuantity = (productId, quantity) => {
    if (quantity < 1) {
      setBag((currentBag) =>
        currentBag.filter((item) => item.id !== productId)
      )
      return
    }

    setBag((currentBag) =>
      currentBag.map((item) =>
        item.id === productId ? { ...item, quantity } : item
      )
    )
  }

  const removeItem = (productId) => {
    setBag((currentBag) =>
      currentBag.filter((item) => item.id !== productId)
    )
  }

  const clearCart = useCallback(() => setBag([]), [])

  const bagCount = bag.reduce(
    (total, item) => total + (Number(item.quantity) || 0),
    0
  )
  const isWishlisted = (productId) => wishlist.includes(productId)

  return (
    <Routes>
      <Route element={<StoreLayout bagCount={bagCount} wishlistCount={wishlist.length} />}>
        <Route
          path="/"
          element={<Home favoriteIds={wishlist} onToggleFavorite={toggleWishlist} />}
        />
        <Route path="/shop" element={<Shop favoriteIds={wishlist} onToggleFavorite={toggleWishlist} />} />
        <Route path="/collections" element={<Collections />} />
        <Route path="/our-story" element={<OurStory />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/shipping-returns" element={<ShippingReturns />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/wishlist" element={<Wishlist favoriteIds={wishlist} onToggleFavorite={toggleWishlist} />} />
        <Route
          path="/products/:id"
          element={
            <ProductDetails
              addToBag={addToBag}
              isWishlisted={isWishlisted}
              onToggleWishlist={toggleWishlist}
            />
          }
        />
        <Route
          path="/cart"
          element={
            <Cart
              items={bag}
              updateQuantity={updateQuantity}
              removeItem={removeItem}
              clearCart={clearCart}
            />
          }
        />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  )
}
