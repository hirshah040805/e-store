"use client"

import Link from "next/link"
import Image from "next/image"
import { useState, useEffect } from "react"
import { formatBannerValidityRange } from "@/lib/coupons"

export interface ActiveHeroCoupon {
  couponCode: string
  discountPercentage: number
  validFrom: string
  validTill: string
  bannerImageUrl: string
}

export interface HeroProductItem {
  id: string
  productId?: string
  name: string
  productName?: string
  handle: string
  slug?: string
  status?: string
  imageUrl?: string
  primaryImage?: string
  additionalImages?: { url: string }[]
}

interface HeroSlide {
  eyebrow: string
  title: string
  subtitle: string
  img: string
  ctaLabel: string
  matchKeywords: string[]
}

const HERO_SLIDES: HeroSlide[] = [
  {
    eyebrow: "Smart Home Storage • 4x More Space",
    title: "Smart Solutions for a Better Everyday.",
    subtitle:
      "Airtight CLASPO Vacuum Storage Bags with Pump — compress bulky blankets, quilts, and seasonal clothes cleanly in minutes.",
    img: "https://res.cloudinary.com/zix98rqa/image/upload/v1796105988/claspo/products/blog/images/blog_vacuum_bag_storage.jpg",
    ctaLabel: "Shop Vacuum Bags",
    matchKeywords: ["vacuum", "bag"],
  },
  {
    eyebrow: "340 GSM Microfiber • Lint & Streak-Free",
    title: "Effortless Shine for Car, Glass & Home.",
    subtitle:
      "Thick 40×40 cm Microfiber Cleaning Cloths engineered for scratch-free drying, polishing, and everyday detailing.",
    img: "https://res.cloudinary.com/zix98rqa/image/upload/v1796105990/claspo/products/blog/images/blog_car_care_microfiber.jpg",
    ctaLabel: "Shop Microfiber Cloths",
    matchKeywords: ["microfiber"],
  },
  {
    eyebrow: "Damage-Free Mounting • Heavy-Duty Hold",
    title: "Organize Walls Without a Single Drill.",
    subtitle:
      "Waterproof self-adhesive wall hooks & transparent nail hooks built for kitchens, bathrooms, frames, and everyday essentials.",
    img: "https://res.cloudinary.com/zix98rqa/image/upload/v1796816231/claspo/products/prod_amz_hooks_transparent/images/amz_ht_01.jpg",
    ctaLabel: "Shop Wall Hooks",
    matchKeywords: ["hook"],
  },
]

function resolveSlideProductHref(slide: HeroSlide, products: HeroProductItem[]): string {
  const activeProducts = products.filter(
    (p) => p && p.status !== "Inactive" && Boolean(p.handle || p.slug || p.id)
  )
  if (activeProducts.length === 0) return "/products"

  const byImage = activeProducts.find(
    (p) =>
      p.primaryImage === slide.img ||
      p.imageUrl === slide.img ||
      p.additionalImages?.some((img) => img.url === slide.img)
  )
  if (byImage) {
    const slugOrId = byImage.handle || byImage.slug || byImage.id
    return `/products/${encodeURIComponent(slugOrId)}`
  }

  const byKeywords = activeProducts.find((p) => {
    const haystack = `${p.name || ""} ${p.productName || ""} ${p.slug || ""} ${p.handle || ""}`.toLowerCase()
    return slide.matchKeywords.every((kw) => haystack.includes(kw))
  })
  if (byKeywords) {
    const slugOrId = byKeywords.handle || byKeywords.slug || byKeywords.id
    return `/products/${encodeURIComponent(slugOrId)}`
  }

  return "/products"
}

export default function Hero({
  activeCoupon = null,
  products = [],
}: {
  activeCoupon?: ActiveHeroCoupon | null
  products?: HeroProductItem[]
}) {
  const [liveCoupon, setLiveCoupon] = useState<ActiveHeroCoupon | null>(activeCoupon)
  const [copiedCode, setCopiedCode] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [activeSlide, setActiveSlide] = useState(0)

  useEffect(() => {
    let mounted = true
    fetch("/api/coupons/active", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!mounted) return
        setLiveCoupon(data?.coupon || null)
        setNowMs(Date.now())
      })
      .catch(() => {})
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    const clock = setInterval(() => setNowMs(Date.now()), 30000)
    return () => clearInterval(clock)
  }, [])

  const isCouponValidNow = Boolean(
    liveCoupon &&
      liveCoupon.bannerImageUrl &&
      nowMs >= new Date(liveCoupon.validFrom).getTime() &&
      nowMs <= new Date(liveCoupon.validTill).getTime()
  )

  const totalSlides = (isCouponValidNow ? 1 : 0) + HERO_SLIDES.length

  useEffect(() => {
    setActiveSlide((prev) => (prev >= totalSlides ? 0 : prev))
  }, [totalSlides])

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % totalSlides)
    }, 5500)
    return () => clearInterval(timer)
  }, [totalSlides])

  const showingCouponSlide = isCouponValidNow && activeSlide === 0
  const productSlideIndex = isCouponValidNow ? activeSlide - 1 : activeSlide
  const current = HERO_SLIDES[productSlideIndex] || HERO_SLIDES[0]
  const currentProductHref = resolveSlideProductHref(current, products)

  const handleCopyCoupon = () => {
    if (!liveCoupon?.couponCode) return
    navigator.clipboard?.writeText(liveCoupon.couponCode).catch(() => {})
    setCopiedCode(true)
    setTimeout(() => setCopiedCode(false), 2000)
  }

  const bgImage = showingCouponSlide && liveCoupon ? liveCoupon.bannerImageUrl : current.img
  const bgAlt = showingCouponSlide && liveCoupon
    ? `Save ${liveCoupon.discountPercentage}% with coupon ${liveCoupon.couponCode}`
    : current.title

  return (
    <section
      aria-label="Featured Storefront Banner"
      style={{
        position: "relative",
        width: "100%",
        minHeight: "clamp(460px, 68vh, 640px)",
        display: "flex",
        alignItems: "center",
        overflow: "hidden",
        background: "#17191C",
      }}
    >
      {/* Full-Bleed Background Image */}
      <Image
        key={bgImage}
        src={bgImage}
        alt={bgAlt}
        fill
        priority
        unoptimized
        sizes="100vw"
        style={{
          objectFit: "cover",
          objectPosition: "center",
          transition: "opacity 0.5s ease",
        }}
      />

      {/* High-Contrast Gradient Overlay for Crisp Typography */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(95deg, rgba(16, 18, 22, 0.90) 0%, rgba(16, 18, 22, 0.72) 48%, rgba(16, 18, 22, 0.32) 100%)",
          zIndex: 1,
        }}
      />

      {/* Unified Full-Width Content Container */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          width: "100%",
          maxWidth: 1360,
          margin: "0 auto",
          padding: "clamp(48px, 7vw, 84px) 24px",
        }}
      >
        <div style={{ maxWidth: 660 }}>
          {/* Eyebrow Pill */}
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "7px 14px",
              borderRadius: 9999,
              background: "rgba(243, 107, 18, 0.18)",
              border: "1px solid rgba(243, 107, 18, 0.45)",
              color: "#FFAE75",
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              marginBottom: 20,
              backdropFilter: "blur(6px)",
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                background: "#F36B12",
                display: "inline-block",
              }}
            />
            <span>
              {showingCouponSlide && liveCoupon
                ? `Limited Offer • ${liveCoupon.discountPercentage}% Off Storewide`
                : current.eyebrow}
            </span>
          </div>

          {/* Main Display Headline */}
          <h1
            style={{
              fontFamily: "var(--font-sora), sans-serif",
              fontSize: "clamp(34px, 5vw, 58px)",
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              color: "#FFFFFF",
              marginBottom: 18,
            }}
          >
            {showingCouponSlide && liveCoupon
              ? `Save ${liveCoupon.discountPercentage}% on All CLASPO Essentials.`
              : current.title}
          </h1>

          {/* Subtitle */}
          <p
            style={{
              fontSize: "clamp(15px, 1.8vw, 18px)",
              lineHeight: 1.65,
              color: "rgba(255, 255, 255, 0.86)",
              marginBottom: 30,
              maxWidth: 560,
            }}
          >
            {showingCouponSlide && liveCoupon
              ? `Use code ${liveCoupon.couponCode} at checkout • ${formatBannerValidityRange(liveCoupon.validFrom, liveCoupon.validTill)}`
              : current.subtitle}
          </p>

          {/* Primary & Secondary CTAs */}
          <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            {showingCouponSlide && liveCoupon ? (
              <>
                <Link
                  href="/products"
                  style={{
                    background: "#F36B12",
                    color: "#FFFFFF",
                    padding: "14px 30px",
                    borderRadius: 8,
                    fontSize: 14.5,
                    fontWeight: 700,
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    boxShadow: "0 6px 20px rgba(243, 107, 18, 0.4)",
                    transition: "background 0.2s ease, transform 0.2s ease",
                  }}
                >
                  <span>Shop the Offer</span>
                  <span>&rarr;</span>
                </Link>
                <button
                  type="button"
                  onClick={handleCopyCoupon}
                  style={{
                    background: "rgba(255, 255, 255, 0.14)",
                    color: "#FFFFFF",
                    border: "1.5px dashed rgba(255, 255, 255, 0.55)",
                    padding: "13px 22px",
                    borderRadius: 8,
                    fontSize: 14,
                    fontWeight: 800,
                    cursor: "pointer",
                    backdropFilter: "blur(6px)",
                    fontFamily: "var(--font-mono), monospace",
                    letterSpacing: "0.06em",
                  }}
                >
                  {copiedCode ? "✓ COPIED CODE" : `COPY: ${liveCoupon.couponCode}`}
                </button>
              </>
            ) : (
              <>
                <Link
                  href={currentProductHref}
                  style={{
                    background: "#F36B12",
                    color: "#FFFFFF",
                    padding: "14px 30px",
                    borderRadius: 8,
                    fontSize: 14.5,
                    fontWeight: 700,
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    boxShadow: "0 6px 20px rgba(243, 107, 18, 0.4)",
                    transition: "background 0.2s ease, transform 0.2s ease",
                  }}
                >
                  <span>{current.ctaLabel}</span>
                  <span>&rarr;</span>
                </Link>
                <Link
                  href="/products"
                  style={{
                    background: "rgba(255, 255, 255, 0.12)",
                    color: "#FFFFFF",
                    border: "1px solid rgba(255, 255, 255, 0.35)",
                    padding: "14px 26px",
                    borderRadius: 8,
                    fontSize: 14.5,
                    fontWeight: 700,
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    backdropFilter: "blur(6px)",
                    transition: "background 0.2s ease",
                  }}
                >
                  <span>Explore All Products</span>
                </Link>
              </>
            )}
          </div>

          {/* Trust Micro-Badges */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "12px 24px",
              marginTop: 32,
              paddingTop: 22,
              borderTop: "1px solid rgba(255, 255, 255, 0.16)",
              color: "rgba(255, 255, 255, 0.85)",
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            <span>✓ Free Shipping Above ₹899</span>
            <span>✓ 7-Day Easy Returns</span>
            <span>✓ Secure Razorpay Checkout</span>
          </div>
        </div>
      </div>

      {/* Bottom Slide Pagination Dots */}
      {totalSlides > 1 && (
        <div
          style={{
            position: "absolute",
            bottom: 22,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 3,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          {Array.from({ length: totalSlides }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveSlide(idx)}
              aria-label={`Go to banner slide ${idx + 1}`}
              style={{
                width: activeSlide === idx ? 28 : 9,
                height: 9,
                borderRadius: 9999,
                background: activeSlide === idx ? "#F36B12" : "rgba(255, 255, 255, 0.45)",
                border: "none",
                cursor: "pointer",
                padding: 0,
                transition: "all 0.25s ease",
              }}
            />
          ))}
        </div>
      )}
    </section>
  )
}
