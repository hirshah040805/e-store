"use client"

import Link from "next/link"
import { useState, useEffect } from "react"
import { formatBannerValidityRange } from "@/lib/coupons"
import { DEFAULT_HERO_BANNER, type HeroBannerData } from "@/lib/db/hero-banner"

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

export default function Hero({
  activeCoupon = null,
  products = [],
  heroBanners = [],
}: {
  activeCoupon?: ActiveHeroCoupon | null
  products?: HeroProductItem[]
  heroBanners?: HeroBannerData[]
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

  const slides = heroBanners.length > 0 ? heroBanners : [DEFAULT_HERO_BANNER]
  const totalSlides = (isCouponValidNow ? 1 : 0) + slides.length

  useEffect(() => {
    setActiveSlide((prev) => (prev >= totalSlides ? 0 : prev))
  }, [totalSlides])

  useEffect(() => {
    if (paused || totalSlides <= 1) return
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % totalSlides)
    }, 5000)
    return () => clearInterval(timer)
  }, [totalSlides, paused])

  const showingCouponSlide = isCouponValidNow && activeSlide === 0
  const bannerIndex = isCouponValidNow ? activeSlide - 1 : activeSlide
  const activeBanner = slides[bannerIndex] || slides[0]
  const current = {
    eyebrow: activeBanner.line1Text,
    line1: activeBanner.line2Text,
    line2: activeBanner.line3Text,
    subtitle: activeBanner.line4Text,
    ctaLabel: activeBanner.ctaText || "SHOP NOW",
    bg: activeBanner.bgColor || "#facbad",
    img: activeBanner.imageUrl || DEFAULT_HERO_BANNER.imageUrl,
    line1Color: activeBanner.line1Color || "#d92e09",
    line2Color: activeBanner.line2Color || "#211c1d",
    line3Color: activeBanner.line3Color || "#d92e09",
    line4Color: activeBanner.line4Color || "#51463f",
    ctaTextColor: activeBanner.ctaTextColor || "#ffffff",
    ctaBgColor: activeBanner.ctaBgColor || "#d40027",
    textAlign: activeBanner.textAlign === "right" ? ("right" as const) : ("left" as const),
  }
  const isRightAligned = !showingCouponSlide && current.textAlign === "right"
  const rawHref = activeBanner.ctaHref || "/products"
  let currentProductHref = rawHref
  if (rawHref.startsWith("/products/") && products.length > 0) {
    const slugOrId = decodeURIComponent(rawHref.slice("/products/".length).split(/[?#]/)[0] || "")
    const exists = products.some(
      (p) =>
        p &&
        p.status !== "Inactive" &&
        (p.slug === slugOrId || p.handle === slugOrId || p.id === slugOrId || p.productId === slugOrId)
    )
    if (!exists) {
      currentProductHref = "/products"
    }
  }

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
        containerType: "inline-size",
        background: showingCouponSlide ? "#211c1d" : "transparent",
        overflow: "hidden",
      }}
    >
      {/* Full-width responsive poster preserving natural aspect ratio */}
      <img
        key={showingCouponSlide && liveCoupon ? liveCoupon.bannerImageUrl : current.img}
        src={showingCouponSlide && liveCoupon ? liveCoupon.bannerImageUrl : current.img}
        alt={showingCouponSlide && liveCoupon ? `Save ${liveCoupon.discountPercentage}%` : `${current.line1} ${current.line2}`}
        loading="eager"
        decoding="async"
        style={{
          width: "100%",
          height: "auto",
          display: "block",
          opacity: showingCouponSlide ? 0.6 : 1,
        }}
      />

      {showingCouponSlide && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(90deg, rgba(33, 28, 29, 0.92) 0%, rgba(33, 28, 29, 0.65) 55%, rgba(33, 28, 29, 0.25) 100%)",
            zIndex: 1,
          }}
        />
      )}

      {/* Unified Content Container */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 2,
          display: "flex",
          alignItems: "center",
        }}
      >
        <div
          className="W"
          style={{
            width: "100%",
            paddingTop: "clamp(12px, 3cqi, 48px)",
            paddingBottom: "clamp(20px, 3.8cqi, 56px)",
          }}
        >
          <div
            style={{
              maxWidth: "clamp(260px, 46cqi, 620px)",
              marginLeft: isRightAligned ? "auto" : 0,
              textAlign: isRightAligned ? "right" : "left",
            }}
          >
            {(showingCouponSlide || current.eyebrow) && (
              <div
                style={{
                  fontSize: "clamp(10px, 1cqi, 14px)",
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: showingCouponSlide ? "#ff99a3" : current.line1Color,
                  marginBottom: "clamp(4px, 0.8cqi, 12px)",
                }}
              >
                {showingCouponSlide && liveCoupon
                  ? `Special Offer • ${liveCoupon.discountPercentage}% Off`
                  : current.eyebrow}
              </div>
            )}

            <h1
              style={{
                fontSize: "clamp(18px, 3.8cqi, 54px)",
                fontWeight: 800,
                lineHeight: 1.06,
                letterSpacing: "-0.03em",
                color: showingCouponSlide ? "#ffffff" : current.line2Color,
                margin: "0 0 clamp(6px, 1cqi, 14px)",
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
                  {current.line1 && <span style={{ color: current.line2Color, display: "block" }}>{current.line1}</span>}
                  {current.line2 && <span style={{ color: current.line3Color, display: "block" }}>{current.line2}</span>}
                </>
              )}
            </h1>

            {(showingCouponSlide || current.subtitle) && (
              <p
                style={{
                  fontSize: "clamp(11px, 1.25cqi, 17px)",
                  lineHeight: 1.5,
                  color: showingCouponSlide ? "rgba(255,255,255,0.88)" : current.line4Color,
                  marginTop: 0,
                  marginBottom: "clamp(10px, 1.8cqi, 26px)",
                  maxWidth: "clamp(220px, 36cqi, 480px)",
                  marginLeft: isRightAligned ? "auto" : 0,
                  marginRight: isRightAligned ? 0 : "auto",
                }}
              >
                {showingCouponSlide && liveCoupon
                  ? `Use code ${liveCoupon.couponCode} at checkout • ${formatBannerValidityRange(liveCoupon.validFrom, liveCoupon.validTill)}`
                  : current.subtitle}
              </p>
            )}

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: isRightAligned ? "flex-end" : "flex-start",
                gap: "clamp(8px, 0.9cqi, 12px)",
                flexWrap: "wrap",
              }}
            >
              {showingCouponSlide && liveCoupon ? (
                <>
                  <Link
                    href="/products"
                    style={{
                      background: "#d40027",
                      color: "#ffffff",
                      padding: "clamp(7px, 0.9cqi, 13px) clamp(14px, 1.9cqi, 26px)",
                      borderRadius: 6,
                      fontSize: "clamp(11px, 1.05cqi, 14.5px)",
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
                      padding: "clamp(6px, 0.85cqi, 12px) clamp(12px, 1.5cqi, 20px)",
                      borderRadius: 6,
                      fontSize: "clamp(10.5px, 1cqi, 13.5px)",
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
                    background: current.ctaBgColor,
                    color: current.ctaTextColor,
                    padding: "clamp(7px, 0.9cqi, 13px) clamp(14px, 2cqi, 28px)",
                    borderRadius: 6,
                    fontSize: "clamp(11px, 1.05cqi, 14.5px)",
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
      </div>

      {/* Bottom-center pill pagination dots */}
      {totalSlides > 1 && (
        <div
          style={{
            position: "absolute",
            bottom: "clamp(8px, 1.2cqi, 18px)",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 3,
            display: "flex",
            gap: "clamp(5px, 0.6cqi, 8px)",
          }}
        >
          {Array.from({ length: totalSlides }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveSlide(idx)}
              aria-label={`Slide ${idx + 1}`}
              style={{
                width: activeSlide === idx ? "clamp(18px, 1.8cqi, 26px)" : "clamp(6px, 0.6cqi, 8px)",
                height: "clamp(6px, 0.6cqi, 8px)",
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
            bottom: "clamp(8px, 1.1cqi, 16px)",
            right: "clamp(10px, 1.8cqi, 24px)",
            zIndex: 3,
            display: "flex",
            gap: "clamp(5px, 0.6cqi, 8px)",
          }}
        >
          <button
            type="button"
            onClick={() => setActiveSlide((prev) => (prev - 1 + totalSlides) % totalSlides)}
            aria-label="Previous feature"
            style={{
              width: "clamp(24px, 2.4cqi, 34px)",
              height: "clamp(24px, 2.4cqi, 34px)",
              borderRadius: "50%",
              background: "rgba(255,255,255,0.88)",
              color: "#211c1d",
              fontSize: "clamp(12px, 1.2cqi, 16px)",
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
              width: "clamp(24px, 2.4cqi, 34px)",
              height: "clamp(24px, 2.4cqi, 34px)",
              borderRadius: "50%",
              background: "rgba(255,255,255,0.88)",
              color: "#211c1d",
              fontSize: "clamp(12px, 1.2cqi, 16px)",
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
              width: "clamp(24px, 2.4cqi, 34px)",
              height: "clamp(24px, 2.4cqi, 34px)",
              borderRadius: "50%",
              background: "rgba(255,255,255,0.88)",
              color: "#211c1d",
              fontSize: "clamp(9px, 0.85cqi, 11px)",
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
