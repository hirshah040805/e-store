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
  line1: string
  line2: string
  subtitle: string
  ctaLabel: string
  bg: string
  tone: string
  img: string
  matchKeywords: string[]
}

const HERO_SLIDES: HeroSlide[] = [
  {
    eyebrow: "Travel edition",
    line1: "Pack more.",
    line2: "Travel light.",
    subtitle: "5 vacuum bags, a hand pump & luggage tags.",
    ctaLabel: "Shop travel",
    bg: "#facbad",
    tone: "#d92e09",
    img: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797846981/claspo/ref_migrated/hero.webp",
    matchKeywords: ["travel"],
  },
  {
    eyebrow: "Coral fleece",
    line1: "Soft touch.",
    line2: "Deep clean.",
    subtitle: "Two 600 GSM cloths for your home and car.",
    ctaLabel: "Shop cloths",
    bg: "#e9d4f6",
    tone: "#6b359e",
    img: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797846983/claspo/ref_migrated/fleece.webp",
    matchKeywords: ["fleece"],
  },
  {
    eyebrow: "Bath essentials",
    line1: "A fresh start.",
    line2: "Every day.",
    subtitle: "Shower and tap filtration in one compact unit.",
    ctaLabel: "Shop bath",
    bg: "#b1e3ff",
    tone: "#005599",
    img: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797846985/claspo/ref_migrated/bath.webp",
    matchKeywords: ["shower", "filter"],
  },
  {
    eyebrow: "Vacuum storage",
    line1: "Store more.",
    line2: "Free up space.",
    subtitle: "Five reusable bags and a hand pump for bulky bedding.",
    ctaLabel: "Shop storage",
    bg: "#fff0c8",
    tone: "#905015",
    img: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797846987/claspo/ref_migrated/storage.webp",
    matchKeywords: ["vacuum", "bag"],
  },
  {
    eyebrow: "Smart Clean towels",
    line1: "Wipe down.",
    line2: "Shine on.",
    subtitle: "Four 360 GSM towels for everyday spills and car care.",
    ctaLabel: "Shop towels",
    bg: "#ffe0cd",
    tone: "#b64116",
    img: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797846990/claspo/ref_migrated/towels.webp",
    matchKeywords: ["microfiber", "smart clean"],
  },
  {
    eyebrow: "Complete car care kit",
    line1: "Wash. Polish.",
    line2: "Drive.",
    subtitle: "Shampoo, polish, a sprayer and cloths in one kit.",
    ctaLabel: "Shop car care",
    bg: "#d6e8f1",
    tone: "#265985",
    img: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797846992/claspo/ref_migrated/car.webp",
    matchKeywords: ["car"],
  },
]

function resolveSlideProductHref(slide: HeroSlide, products: HeroProductItem[]): string {
  const activeProducts = products.filter(
    (p) => p && p.status !== "Inactive" && Boolean(p.handle || p.slug || p.id)
  )
  if (activeProducts.length === 0) return "/products"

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
  const [paused, setPaused] = useState(false)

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
    if (paused) return
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % totalSlides)
    }, 5000)
    return () => clearInterval(timer)
  }, [totalSlides, paused])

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

  return (
    <section
      id="banner"
      aria-label="Featured Storefront Banner"
      style={{
        position: "relative",
        width: "100%",
        minHeight: "clamp(380px, 42vw, 520px)",
        background: showingCouponSlide ? "#211c1d" : current.bg,
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        transition: "background 0.4s ease",
      }}
    >
      {/* Full-bleed background visual */}
      <Image
        key={showingCouponSlide && liveCoupon ? liveCoupon.bannerImageUrl : current.img}
        src={showingCouponSlide && liveCoupon ? liveCoupon.bannerImageUrl : current.img}
        alt={showingCouponSlide && liveCoupon ? `Save ${liveCoupon.discountPercentage}%` : `${current.line1} ${current.line2}`}
        fill
        priority
        unoptimized
        sizes="100vw"
        style={{
          objectFit: "cover",
          objectPosition: "right center",
          opacity: showingCouponSlide ? 0.6 : 1,
        }}
      />

      {/* Editorial left-to-right gradient wash matching reference hero */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background: showingCouponSlide
            ? "linear-gradient(90deg, rgba(33, 28, 29, 0.92) 0%, rgba(33, 28, 29, 0.65) 55%, rgba(33, 28, 29, 0.25) 100%)"
            : `linear-gradient(90deg, ${current.bg} 0%, ${current.bg}dc 36%, transparent 68%)`,
          zIndex: 1,
        }}
      />

      {/* Unified Content Container */}
      <div
        className="W"
        style={{
          position: "relative",
          zIndex: 2,
          width: "100%",
          paddingTop: "clamp(40px, 5vw, 68px)",
          paddingBottom: "clamp(54px, 6vw, 76px)",
        }}
      >
        <div style={{ maxWidth: 620 }}>
          <div
            style={{
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: showingCouponSlide ? "#ff99a3" : current.tone,
              marginBottom: 12,
            }}
          >
            {showingCouponSlide && liveCoupon
              ? `Special Offer • ${liveCoupon.discountPercentage}% Off`
              : current.eyebrow}
          </div>

          <h1
            style={{
              fontSize: "clamp(34px, 5vw, 56px)",
              fontWeight: 800,
              lineHeight: 1.06,
              letterSpacing: "-0.03em",
              color: showingCouponSlide ? "#ffffff" : "#211c1d",
              marginBottom: 14,
            }}
          >
            {showingCouponSlide && liveCoupon ? (
              <>
                Save {liveCoupon.discountPercentage}% today.
                <br />
                <span style={{ color: "#ff99a3" }}>Limited time offer.</span>
              </>
            ) : (
              <>
                {current.line1}
                <br />
                <span style={{ color: current.tone }}>{current.line2}</span>
              </>
            )}
          </h1>

          <p
            style={{
              fontSize: "clamp(15px, 1.6vw, 17px)",
              lineHeight: 1.6,
              color: showingCouponSlide ? "rgba(255,255,255,0.88)" : "#51463f",
              marginBottom: 26,
              maxWidth: 480,
            }}
          >
            {showingCouponSlide && liveCoupon
              ? `Use code ${liveCoupon.couponCode} at checkout • ${formatBannerValidityRange(liveCoupon.validFrom, liveCoupon.validTill)}`
              : current.subtitle}
          </p>

          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            {showingCouponSlide && liveCoupon ? (
              <>
                <Link
                  href="/products"
                  style={{
                    background: "#d40027",
                    color: "#ffffff",
                    padding: "13px 26px",
                    borderRadius: 6,
                    fontSize: 14.5,
                    fontWeight: 700,
                    boxShadow: "0 2px 6px rgba(96, 34, 6, 0.14)",
                  }}
                >
                  Shop now
                </Link>
                <button
                  type="button"
                  onClick={handleCopyCoupon}
                  style={{
                    background: "#ffffff",
                    color: "#211c1d",
                    padding: "12px 20px",
                    borderRadius: 6,
                    fontSize: 13.5,
                    fontWeight: 800,
                    fontFamily: "var(--font-mono), monospace",
                  }}
                >
                  {copiedCode ? "✓ Copied" : `Copy: ${liveCoupon.couponCode}`}
                </button>
              </>
            ) : (
              <Link
                href={currentProductHref}
                style={{
                  background: "#d40027",
                  color: "#ffffff",
                  padding: "13px 28px",
                  borderRadius: 6,
                  fontSize: 14.5,
                  fontWeight: 700,
                  boxShadow: "0 2px 6px rgba(96, 34, 6, 0.14)",
                }}
              >
                {current.ctaLabel}
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Bottom-center pill pagination dots */}
      {totalSlides > 1 && (
        <div
          style={{
            position: "absolute",
            bottom: 18,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 3,
            display: "flex",
            gap: 8,
          }}
        >
          {Array.from({ length: totalSlides }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveSlide(idx)}
              aria-label={`Slide ${idx + 1}`}
              style={{
                width: activeSlide === idx ? 26 : 8,
                height: 8,
                borderRadius: 9999,
                background: activeSlide === idx ? "#d40027" : "rgba(33, 28, 29, 0.25)",
                transition: "all 0.25s ease",
              }}
            />
          ))}
        </div>
      )}

      {/* Bottom-right circular controls */}
      {totalSlides > 1 && (
        <div
          style={{
            position: "absolute",
            bottom: 16,
            right: 24,
            zIndex: 3,
            display: "flex",
            gap: 8,
          }}
        >
          <button
            type="button"
            onClick={() => setActiveSlide((prev) => (prev - 1 + totalSlides) % totalSlides)}
            aria-label="Previous feature"
            style={{
              width: 34,
              height: 34,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.88)",
              color: "#211c1d",
              fontSize: 16,
              fontWeight: 700,
              boxShadow: "0 2px 6px rgba(0,0,0,0.08)",
            }}
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => setActiveSlide((prev) => (prev + 1) % totalSlides)}
            aria-label="Next feature"
            style={{
              width: 34,
              height: 34,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.88)",
              color: "#211c1d",
              fontSize: 16,
              fontWeight: 700,
              boxShadow: "0 2px 6px rgba(0,0,0,0.08)",
            }}
          >
            ›
          </button>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Play slides" : "Pause slides"}
            style={{
              width: 34,
              height: 34,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.88)",
              color: "#211c1d",
              fontSize: 11,
              fontWeight: 800,
              boxShadow: "0 2px 6px rgba(0,0,0,0.08)",
            }}
          >
            {paused ? "▶" : "Ⅱ"}
          </button>
        </div>
      )}
    </section>
  )
}
