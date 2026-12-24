import type { Metadata } from "next"
import { getProducts, getBlogs, getAllCoupons } from "@/lib/sheets"
import { getActiveHeroBanners } from "@/lib/db/hero-banner"
import { selectActivePublishedCoupon } from "@/lib/coupons"
import Hero from "@/components/Hero"
import CategoryShowcase from "@/components/CategoryShowcase"
import FeaturedProducts from "@/components/FeaturedProducts"
import VideoShowcase from "@/components/VideoShowcase"
import BuyingGuide from "@/components/BuyingGuide"
import LatestBlogs from "@/components/LatestBlogs"
import FaqSection from "@/components/FaqSection"
import MaintenanceNotice from "@/components/MaintenanceNotice"

export const metadata: Metadata = {
  title: "CLASPO – Smart Home Solutions & Everyday Essentials",
  description:
    "Discover airtight Vacuum Bags, drill-free Adhesive Hooks, plush Microfiber Towels, and everyday home organization essentials at CLASPO.",
  openGraph: {
    title: "CLASPO – Smart Home Solutions & Everyday Essentials",
    description:
      "Discover airtight Vacuum Bags, drill-free Adhesive Hooks, plush Microfiber Towels, and everyday home organization essentials at CLASPO.",
    url: "https://claspo.store",
    siteName: "CLASPO",
    type: "website",
  },
}

export const revalidate = 60

export default async function HomePage() {
  const [products, blogs, coupons, heroBanners] = await Promise.all([
    getProducts().catch((err) => {
      console.error("[HomePage] Failed to fetch products:", err?.message || err)
      return []
    }),
    getBlogs(true).catch((err) => {
      console.error("[HomePage] Failed to fetch blogs:", err?.message || err)
      return []
    }),
    getAllCoupons().catch((err) => {
      console.error("[HomePage] Failed to fetch coupons:", err?.message || err)
      return []
    }),
    getActiveHeroBanners("hero").catch(() => []),
  ])

  const active = selectActivePublishedCoupon(coupons)
  const activeCoupon = active
    ? {
        couponCode: active.couponCode,
        discountPercentage: active.discountPercentage,
        validFrom: active.validFrom,
        validTill: active.validTill,
        bannerImageUrl: active.bannerImageUrl,
      }
    : null

  return (
    <div style={{ paddingTop: 76 }}>
      <MaintenanceNotice />

      {/* 1. Full-Width Hero Carousel */}
      <Hero activeCoupon={activeCoupon} products={products} heroBanners={heroBanners} />

      {/* 2. Shop by Product (Circular Shortcuts) */}
      <CategoryShowcase products={products} />

      {/* 3. All Products (Category Pills + Sort + Product Grid) */}
      <FeaturedProducts products={products} />

      {/* 4. CLASPO in Action (Product Videos) */}
      <VideoShowcase products={products} />

      {/* 5. Buying Guide */}
      <BuyingGuide products={products} />

      {/* 5. From the Blog */}
      <LatestBlogs blogs={blogs} />

      {/* 6. Common Questions */}
      <FaqSection />
    </div>
  )
}
