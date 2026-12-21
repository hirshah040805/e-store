import type { Metadata } from "next"
import { getProducts, getBlogs, getAllCoupons } from "@/lib/sheets"
import { selectActivePublishedCoupon } from "@/lib/coupons"
import Hero from "@/components/Hero"
import CategoryShowcase from "@/components/CategoryShowcase"
import ShoppingPlatforms from "@/components/ShoppingPlatforms"
import FeaturedProducts from "@/components/FeaturedProducts"
import PromotionalBanners from "@/components/PromotionalBanners"
import WhyUs from "@/components/WhyUs"
import About from "@/components/About"
import LatestBlogs from "@/components/LatestBlogs"
import Cta from "@/components/Cta"
import FreeShippingBanner from "@/components/FreeShippingBanner"
import MaintenanceNotice from "@/components/MaintenanceNotice"

export const metadata: Metadata = {
  title: "CLASPO – Smart Home Solutions & Everyday Essentials",
  description:
    "Discover airtight Vacuum Bags, drill-free Adhesive Hooks, plush Microfiber & Fleece Towels, Water Shower Filters, and Car Care Kits at CLASPO.",
  openGraph: {
    title: "CLASPO – Smart Home Solutions & Everyday Essentials",
    description:
      "Discover airtight Vacuum Bags, drill-free Adhesive Hooks, plush Microfiber & Fleece Towels, Water Shower Filters, and Car Care Kits at CLASPO.",
    url: "https://claspo.store",
    siteName: "CLASPO",
    type: "website",
  },
}

export const revalidate = 60

export default async function HomePage() {
  const [products, blogs, coupons] = await Promise.all([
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
      <FreeShippingBanner variant="floating" />

      {/* 1. Full-Width Hero Banner */}
      <Hero activeCoupon={activeCoupon} products={products} />

      {/* 2. Shop by Category (Derived from Uploaded Products) */}
      <CategoryShowcase products={products} />

      {/* 3. Featured Products (Discover Our Popular Picks) */}
      <FeaturedProducts products={products} />

      {/* 4. Shop Your Way - Multi-Platform Ordering */}
      <ShoppingPlatforms />

      {/* 4. Promotional Banners & Special Deals */}
      <PromotionalBanners />

      {/* 5. Why CLASPO (Small Solutions. Big Difference.) */}
      <WhyUs />

      {/* 6. About CLASPO (Making Everyday Living Smarter, Simpler, and Better) */}
      <About />

      {/* 7. Latest Blogs & Home Living Guides */}
      <LatestBlogs blogs={blogs} />

      {/* 8. Stay Connected with CLASPO Newsletter & Support */}
      <Cta />
    </div>
  )
}
