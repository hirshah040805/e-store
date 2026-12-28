"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import type { Product } from "@/lib/sheets"
import { formatPrice } from "@/lib/format"
import { getProductEditorial } from "@/lib/product-editorial"

export interface MediaItem {
  type: "image" | "video"
  url: string
  thumbnail?: string
}

const DEFAULT_FAQS = [
  {
    q: "What comes in the box?",
    a: "Every unit arrives in sealed CLASPO retail packaging with all included accessories and care instructions.",
  },
  {
    q: "How do I use and maintain it?",
    a: "Follow the step-by-step guide in the Product details section above. Regular gentle care keeps performance consistent.",
  },
  {
    q: "How do I register my warranty?",
    a: "Visit claspo.store/cubeofclarity with your order number and purchase details to register your product warranty in under a minute.",
  },
]

export function ProductStickySubNav({
  hasVideo,
  onWatchDemo,
}: {
  hasVideo: boolean
  onWatchDemo: () => void
}) {
  const [visible, setVisible] = useState(false)
  const [active, setActive] = useState("pd-overview")

  const tabs = [
    { id: "pd-overview", label: "Overview" },
    { id: "pd-deep-dive", label: "Deep dive" },
    { id: "pd-details", label: "Specifications" },
    { id: "pd-faqs", label: "FAQs" },
    { id: "pd-reels", label: "Reels" },
  ]

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 140)
      const current =
        tabs
          .map((t) => t.id)
          .filter((id) => {
            const el = document.getElementById(id)
            return el ? el.getBoundingClientRect().top < 140 : false
          })
          .pop() || "pd-overview"
      setActive(current)
    }
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  const scrollTo = (id: string) => {
    setActive(id)
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height: 54,
        zIndex: 50,
        background: "#FFFFFF",
        borderBottom: "1px solid #eadfe0",
        display: visible ? "flex" : "none",
        alignItems: "center",
      }}
    >
      <div
        className="W"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 24,
          overflowX: "auto",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 30 }}>
          {tabs.map((t) => {
            const isAct = active === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => scrollTo(t.id)}
                style={{
                  background: "none",
                  border: "none",
                  borderBottom: isAct ? "3px solid #d40027" : "3px solid transparent",
                  lineHeight: "51px",
                  padding: 0,
                  fontSize: 14,
                  fontWeight: isAct ? 700 : 500,
                  color: "#211c1d",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {t.label}
              </button>
            )
          })}
        </div>

        {hasVideo && (
          <button
            type="button"
            onClick={onWatchDemo}
            style={{
              background: "none",
              border: "none",
              fontSize: 14,
              fontWeight: 700,
              color: "#211c1d",
              cursor: "pointer",
              whiteSpace: "nowrap",
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <span>▶</span> Watch demo
          </button>
        )}
      </div>
    </div>
  )
}

export function ProductRightDeepDive({
  product,
  mediaItems,
  onOpenMediaIndex,
}: {
  product: Omit<Product, "activeStock">
  mediaItems: MediaItem[]
  onOpenMediaIndex: (idx: number) => void
}) {
  const editorial = getProductEditorial(product.handle, product.name)
  const adminDeepDive = product.deepDive
  const imageMedia = mediaItems.filter((m) => m.type === "image")
  const adminCards = Array.isArray(adminDeepDive?.cards) && adminDeepDive.cards.length > 0 ? adminDeepDive.cards : null

  const deepDiveCards = adminCards
    ? adminCards.slice(0, 3).map((c, i) => ({
        url: c.imageUrl,
        caption: c.caption || editorial?.deepDiveCaptions[i] || "",
        mediaIdx: Math.max(0, mediaItems.findIndex((m) => m.url === c.imageUrl)),
      }))
    : [0, 1, 2].map((i) => {
        const img = imageMedia[i + 1] || imageMedia[i] || imageMedia[0]
        const step = Array.isArray(product.howToUse) ? product.howToUse[i] : undefined
        return {
          url: img?.url || product.imageUrl || "",
          caption:
            editorial?.deepDiveCaptions[i] ||
            step?.title ||
            (i === 0 ? "Built for everyday use" : i === 1 ? "Clean, reliable finish" : "Durable CLASPO quality"),
          mediaIdx: img ? mediaItems.findIndex((m) => m.url === img.url) : 0,
        }
      })

  return (
    <section
      id="pd-deep-dive"
      style={{
        padding: "32px 0",
        marginTop: 28,
        borderTop: "1px solid #eadfe0",
        scrollMarginTop: 64,
      }}
    >
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.16em", color: "#a5081a", textTransform: "uppercase", marginBottom: 10 }}>
        Deep dive
      </div>
      <h2 style={{ fontSize: "clamp(26px, 2.25vw, 38px)", fontWeight: 800, lineHeight: 1.1, letterSpacing: "-0.04em", color: "#211c1d", margin: "0 0 14px" }}>
        {adminDeepDive?.title || editorial?.deepDiveTitle || "Designed for smarter everyday spaces."}
      </h2>
      <p style={{ fontSize: 16, color: "#51463f", lineHeight: 1.65, margin: "0 0 20px" }}>
        {adminDeepDive?.body || editorial?.deepDiveBody || product.shortDescription || product.description}
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
        {deepDiveCards.map((card, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => onOpenMediaIndex(Math.max(0, card.mediaIdx))}
            style={{
              position: "relative",
              borderRadius: 16,
              overflow: "hidden",
              border: "none",
              aspectRatio: "1 / 1",
              padding: 0,
              cursor: "pointer",
              background: "#f4f4f4",
            }}
          >
            {card.url && (
              <img
                src={card.url}
                alt={card.caption}
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            )}
            <div
              style={{
                position: "absolute",
                inset: "auto 0 0",
                background: "linear-gradient(transparent, rgba(0,0,0,0.75))",
                padding: "28% 8% 8%",
                textAlign: "left",
              }}
            >
              <span style={{ color: "#FFFFFF", fontSize: 13.5, fontWeight: 700, lineHeight: 1.25 }}>
                {card.caption}
              </span>
            </div>
          </button>
        ))}
      </div>
    </section>
  )
}

export function ProductRightDetails({
  product,
  onOpenReviews,
}: {
  product: Omit<Product, "activeStock">
  onOpenReviews?: () => void
}) {
  const [tab, setTab] = useState<"overview" | "specs" | "how">("overview")

  const overviewText =
    product.overview?.trim() ||
    product.description?.trim() ||
    product.shortDescription?.trim() ||
    ""
  const specsText = product.specifications?.trim() || ""

  return (
    <section
      id="pd-details"
      style={{
        padding: "32px 0",
        borderTop: "1px solid #eadfe0",
        scrollMarginTop: 64,
      }}
    >
      <h2
        style={{
          fontSize: "clamp(26px, 2.25vw, 38px)",
          fontWeight: 800,
          letterSpacing: "-0.04em",
          color: "#211c1d",
          margin: "0 0 16px",
        }}
      >
        Product details
      </h2>

      <div style={{ display: "flex", gap: 22, borderBottom: "1px solid #ddd", marginBottom: 18, overflowX: "auto" }}>
        {(
          [
            { key: "overview", label: "Overview" },
            { key: "specs", label: "Specifications" },
            { key: "how", label: "How to Use" },
          ] as const
        ).map((t) => {
          const active = tab === t.key
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              style={{
                background: "none",
                border: "none",
                borderBottom: active ? "3px solid #d40027" : "3px solid transparent",
                padding: "10px 0",
                fontSize: 14,
                fontWeight: active ? 700 : 500,
                color: active ? "#211c1d" : "#51463f",
                cursor: "pointer",
                whiteSpace: "nowrap",
                transition: "color 0.15s ease, border-color 0.15s ease",
              }}
            >
              {t.label}
            </button>
          )
        })}
        {onOpenReviews && (
          <button
            type="button"
            onClick={onOpenReviews}
            style={{
              background: "none",
              border: "none",
              borderBottom: "3px solid transparent",
              padding: "10px 0",
              fontSize: 14,
              fontWeight: 500,
              color: "#70625a",
              cursor: "pointer",
              marginLeft: "auto",
              whiteSpace: "nowrap",
            }}
          >
            Reviews &amp; Returns
          </button>
        )}
      </div>

      {tab === "overview" && (
        <div style={{ fontSize: 15, lineHeight: 1.65, color: "#51463f", whiteSpace: "pre-line" }}>
          {overviewText ? (
            <p style={{ margin: "0 0 14px" }}>{overviewText}</p>
          ) : (
            <p style={{ margin: "0 0 14px", color: "#70625a" }}>No overview available for this product.</p>
          )}
          {product.shortDescription && product.shortDescription.trim() !== overviewText && (
            <>
              <div style={{ fontWeight: 700, color: "#211c1d", marginBottom: 6 }}>Best for</div>
              <p style={{ margin: 0 }}>{product.shortDescription}</p>
            </>
          )}
        </div>
      )}

      {tab === "specs" && (
        <div>
          {specsText ? (
            <>
              <div style={{ fontSize: 14.5, lineHeight: 1.65, color: "#51463f", whiteSpace: "pre-line", marginBottom: 14 }}>
                {specsText}
              </div>
              {([
                ["Product", product.name],
                ...(product.category ? [["Category", product.category] as [string, string]] : []),
              ] as [string, string][]).map(([k, v]) => (
                <div
                  key={k}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "30% 1fr",
                    gap: 12,
                    padding: "12px 0",
                    borderBottom: "1px solid #eee",
                    fontSize: 14.5,
                  }}
                >
                  <b style={{ color: "#211c1d" }}>{k}</b>
                  <span style={{ color: "#51463f" }}>{v}</span>
                </div>
              ))}
            </>
          ) : (
            <p style={{ margin: 0, fontSize: 15, color: "#70625a" }}>
              No specifications available for this product.
            </p>
          )}
        </div>
      )}

      {tab === "how" && (
        <div style={{ fontSize: 15, lineHeight: 1.65, color: "#51463f" }}>
          {Array.isArray(product.howToUse) && product.howToUse.length > 0 ? (
            <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 8 }}>
              {product.howToUse.map((step, i) => (
                <li key={i}>
                  <strong style={{ color: "#211c1d" }}>{step.title}</strong>
                  {step.instruction ? <div style={{ marginTop: 2 }}>{step.instruction}</div> : null}
                </li>
              ))}
            </ol>
          ) : (
            <p style={{ margin: 0, color: "#70625a" }}>
              No usage instructions available for this product.
            </p>
          )}
        </div>
      )}
    </section>
  )
}

export function ProductRightFaqs({ product }: { product: Omit<Product, "activeStock"> }) {
  const [openFaq, setOpenFaq] = useState<number | null>(null)
  const editorial = getProductEditorial(product.handle, product.name)

  const faqs = editorial?.faqs?.length
    ? editorial.faqs
    : [
        {
          q: `How does ${product.name} work best?`,
          a: product.shortDescription || product.description || DEFAULT_FAQS[0].a,
        },
        ...DEFAULT_FAQS,
      ]

  return (
    <section
      id="pd-faqs"
      style={{
        padding: "32px 0",
        borderTop: "1px solid #eadfe0",
        scrollMarginTop: 64,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 14 }}>
        <h2 style={{ fontSize: "clamp(26px, 2.25vw, 38px)", fontWeight: 800, letterSpacing: "-0.04em", color: "#211c1d", margin: 0 }}>
          FAQs
        </h2>
        <Link href="/contact" style={{ fontSize: 14, fontWeight: 600, color: "#211c1d", textDecoration: "underline" }}>
          Ask CLASPO
        </Link>
      </div>

      <div>
        {faqs.map((f, idx) => {
          const isOpen = openFaq === idx
          return (
            <div key={idx} style={{ borderBottom: "1px solid #eee" }}>
              <button
                type="button"
                onClick={() => setOpenFaq(isOpen ? null : idx)}
                style={{
                  width: "100%",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "16px 0",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  textAlign: "left",
                  fontSize: 15,
                  fontWeight: 700,
                  color: "#211c1d",
                }}
              >
                <span>{f.q}</span>
                <span style={{ fontSize: 18, fontWeight: 500, color: "#70625a", marginLeft: 12 }}>
                  {isOpen ? "−" : "+"}
                </span>
              </button>
              {isOpen && (
                <div style={{ padding: "0 0 16px", fontSize: 14.5, lineHeight: 1.65, color: "#51463f" }}>
                  {f.a}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default function ProductDetailSections({
  product,
  mediaItems,
  relatedProducts,
  onOpenMediaIndex,
}: {
  product: Omit<Product, "activeStock">
  mediaItems: MediaItem[]
  relatedProducts: Omit<Product, "activeStock" | "colors">[]
  onOpenMediaIndex: (idx: number) => void
}) {
  const [activeReelVideo, setActiveReelVideo] = useState<{ url: string; label?: string } | null>(null)
  const editorial = getProductEditorial(product.handle, product.name)
  const adminReels = Array.isArray(product.socialReels) && product.socialReels.length > 0 ? product.socialReels : null
  const editorialReels = adminReels ?? editorial?.reels ?? []
  const reelItems = mediaItems.slice(0, 8)
  const bannerCfg = product.editorialBanner
  const bannerImage = bannerCfg?.imageUrl || product.imageUrl || ""
  const bannerEyebrow = bannerCfg?.eyebrow || `CLASPO BLOG \u00A0/\u00A0 ${product.name}`
  const bannerHeadline = bannerCfg?.headline || editorial?.blogHeadline || `Get more out of your ${product.name}`
  const bannerCtaLabel = bannerCfg?.ctaLabel || "Read the guide"
  const bannerCtaHref = bannerCfg?.ctaHref || "/blog"
  const bannerBg = bannerCfg?.bgColor || "#E9DDF8"
  const bannerText = bannerCfg?.textColor || "#211c1d"

  return (
    <>
      {/* ── Full-Width Edge-to-Edge Editorial / Blog Banner ── */}
      <section
        id="pd-guide-banner"
        style={{
          position: "relative",
          width: "100%",
          minHeight: "clamp(320px, 28vw, 460px)",
          background: bannerBg,
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
        }}
      >
        {bannerImage && (
          <img
            src={bannerImage}
            alt={product.name}
            style={{
              position: "absolute",
              right: 0,
              top: 0,
              height: "100%",
              width: "56%",
              objectFit: "cover",
              objectPosition: "center",
              pointerEvents: "none",
            }}
          />
        )}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `linear-gradient(90deg, ${bannerBg} 0%, ${bannerBg} 42%, transparent 78%)`,
            pointerEvents: "none",
          }}
        />
        <div
          style={{
            position: "relative",
            zIndex: 1,
            width: "100%",
            padding: "48px max(5%, (100vw - 1450px)/2)",
          }}
        >
          <div style={{ maxWidth: 560 }}>
            <div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: "0.14em", color: bannerText, opacity: 0.78, textTransform: "uppercase", marginBottom: 12 }}>
              {bannerEyebrow}
            </div>
            <h2 style={{ fontSize: "clamp(30px, 3.2vw, 50px)", fontWeight: 800, lineHeight: 1.06, letterSpacing: "-0.04em", color: bannerText, margin: "0 0 26px" }}>
              {bannerHeadline}
            </h2>
            <Link
              href={bannerCtaHref}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                padding: "13px 26px",
                borderRadius: 9,
                background: "#d40027",
                color: "#FFFFFF",
                fontWeight: 700,
                fontSize: 14.5,
                textDecoration: "none",
              }}
            >
              {bannerCtaLabel} &nbsp;&rarr;
            </Link>
          </div>
        </div>
      </section>

      {/* ── Trending on Socials / Reels (Full-Bleed Even Strip) ── */}
      {(editorialReels.length > 0 || reelItems.length > 0) && (
        <section
          id="pd-reels"
          style={{
            padding: "clamp(36px, 3vw, 60px) 2.95% clamp(48px, 4vw, 84px)",
            background: "#FFFFFF",
            scrollMarginTop: 64,
          }}
        >
          <h2 style={{ fontSize: "clamp(28px, 2.2vw, 44px)", fontWeight: 800, letterSpacing: "-0.045em", color: "#080808", margin: "0 0 26px", lineHeight: 0.98 }}>
            Trending on socials
            <br />
            right now
          </h2>
          <div
            style={{
              display: "flex",
              gap: "clamp(9px, 0.7vw, 18px)",
              overflowX: "auto",
              padding: "2px 0 6px",
            }}
          >
            {editorialReels.length > 0
              ? editorialReels.map((reel, idx) => (
                  <button
                    key={`${reel.video}-${idx}`}
                    type="button"
                    onClick={() => setActiveReelVideo({ url: reel.video, label: reel.label })}
                    style={{
                      position: "relative",
                      flex: "1 0 0",
                      minWidth: 135,
                      aspectRatio: "9 / 16",
                      borderRadius: 6,
                      overflow: "hidden",
                      border: "none",
                      padding: 0,
                      cursor: "pointer",
                      background: "#f1f1f1",
                      boxShadow: "0 2px 4px rgba(0,0,0,0.12)",
                    }}
                  >
                    <video
                      src={reel.preview}
                      poster={reel.poster || product.imageUrl || undefined}
                      muted
                      loop
                      autoPlay
                      playsInline
                      preload="metadata"
                      onLoadedMetadata={(e) => {
                        if (idx === editorialReels.length - 1 && e.currentTarget.duration > 11) {
                          e.currentTarget.currentTime = 11
                        }
                      }}
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    />
                  </button>
                ))
              : reelItems.map((m, idx) => (
                  <button
                    key={`${m.url}-${idx}`}
                    type="button"
                    onClick={() => onOpenMediaIndex(idx)}
                    style={{
                      position: "relative",
                      flex: "1 0 0",
                      minWidth: 135,
                      aspectRatio: "9 / 16",
                      borderRadius: 6,
                      overflow: "hidden",
                      border: "none",
                      padding: 0,
                      cursor: "pointer",
                      background: "#f1f1f1",
                    }}
                  >
                    <img
                      src={m.type === "video" ? m.thumbnail || product.imageUrl || "" : m.url}
                      alt={`${product.name} showcase ${idx + 1}`}
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    />
                  </button>
                ))}
          </div>
        </section>
      )}

      {/* ── You May Also Like ── */}
      {relatedProducts.length > 0 && (
        <section style={{ padding: "64px max(5%, (100vw - 1450px)/2) 92px", background: "#fff8f8" }}>
          <h2 style={{ fontSize: "clamp(30px, 3vw, 48px)", fontWeight: 800, letterSpacing: "-0.045em", color: "#211c1d", margin: "0 0 28px" }}>
            You may also like
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 20 }}>
            {relatedProducts.map((rp) => {
              const effPrice =
                rp.discountPrice != null && rp.discountPrice > 0 && rp.discountPrice < rp.price
                  ? rp.discountPrice
                  : rp.price
              return (
                <Link
                  key={rp.productId || rp.id}
                  href={`/products/${rp.handle || rp.id}`}
                  style={{ textDecoration: "none", color: "inherit", display: "block" }}
                >
                  <div
                    style={{
                      aspectRatio: "1 / 1",
                      borderRadius: 18,
                      overflow: "hidden",
                      background: "#FFFFFF",
                      marginBottom: 12,
                    }}
                  >
                    {rp.imageUrl && (
                      <img
                        src={rp.imageUrl}
                        alt={rp.name}
                        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                      />
                    )}
                  </div>
                  <strong style={{ display: "inline-block", margin: "4px 0 4px", fontSize: 18, color: "#211c1d" }}>
                    {rp.name}
                  </strong>
                  <div style={{ fontSize: 15, color: "#51463f" }}>{formatPrice(effPrice)}</div>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {activeReelVideo && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveReelVideo(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(17,24,39,0.85)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "relative",
              width: "100%",
              maxWidth: 420,
              background: "#000000",
              borderRadius: 16,
              overflow: "hidden",
              boxShadow: "0 20px 50px rgba(0,0,0,0.4)",
            }}
          >
            <button
              type="button"
              onClick={() => setActiveReelVideo(null)}
              aria-label="Close video"
              style={{
                position: "absolute",
                top: 10,
                right: 10,
                zIndex: 2,
                width: 34,
                height: 34,
                borderRadius: "50%",
                border: "none",
                background: "rgba(255,255,255,0.9)",
                color: "#111827",
                fontWeight: 900,
                fontSize: 16,
                cursor: "pointer",
              }}
            >
              ✕
            </button>
            <video
              src={activeReelVideo.url}
              controls
              autoPlay
              playsInline
              style={{ width: "100%", maxHeight: "82vh", display: "block" }}
            />
          </div>
        </div>
      )}
    </>
  )
}
