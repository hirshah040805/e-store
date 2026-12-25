"use client"

import { useState, useRef, useMemo } from "react"
import Link from "next/link"
import type { Product } from "@/lib/sheets"
import type { ClaspoInActionData } from "@/lib/db/manage-sections"

interface VideoShowcaseProps {
  products?: Product[]
  items?: ClaspoInActionData[]
}

interface ActionCardItem {
  id: string
  title: string
  caption: string
  mediaType: "image" | "video"
  mediaUrl: string
  posterUrl: string
  productHref: string
}

export default function VideoShowcase({ products = [], items }: VideoShowcaseProps) {
  const [pausedAll, setPausedAll] = useState(false)
  const [activeItem, setActiveItem] = useState<ActionCardItem | null>(null)
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({})

  const displayItems: ActionCardItem[] = useMemo(() => {
    if (items !== undefined) {
      return items.map((item) => {
        let safeHref = item.productHref || "/products"
        if (safeHref.startsWith("/products/") && products.length > 0) {
          const slugOrId = decodeURIComponent(safeHref.slice("/products/".length).split(/[?#]/)[0] || "")
          const exists = products.some(
            (p) =>
              p &&
              p.status !== "Inactive" &&
              (p.slug === slugOrId || p.handle === slugOrId || p.id === slugOrId || p.productId === slugOrId)
          )
          if (!exists) safeHref = "/products"
        }
        return {
          id: item.id,
          title: item.title,
          caption: item.caption || "",
          mediaType: item.mediaType,
          mediaUrl: item.mediaUrl,
          posterUrl: item.posterUrl || "",
          productHref: safeHref,
        }
      })
    }

    return products
      .filter((p) => {
        if (!p.primaryVideo) return false
        const id = (p.productId || p.id || "").toLowerCase()
        const handle = (p.handle || p.slug || "").toLowerCase()
        const name = (p.name || "").toLowerCase()
        if (
          id === "prod_claspo_microfiber_grey_4pack" ||
          handle.includes("microfiber-cleaning-cloth") ||
          name.includes("microfiber cleaning cloth") ||
          p.primaryVideo.endsWith(".m3u8")
        ) {
          return false
        }
        return true
      })
      .slice(0, 6)
      .map((p) => ({
        id: p.id || p.handle,
        title: p.name,
        caption: p.category || "15s product demo",
        mediaType: "video" as const,
        mediaUrl: p.primaryVideo || "",
        posterUrl: p.primaryImage || "",
        productHref: `/products/${p.handle || p.slug || p.id}`,
      }))
  }, [products, items])

  if (displayItems.length === 0) return null

  const videoCount = displayItems.filter((i) => i.mediaType === "video").length

  const toggleAllVideos = () => {
    const next = !pausedAll
    setPausedAll(next)
    Object.values(videoRefs.current).forEach((el) => {
      if (!el) return
      if (next) el.pause()
      else el.play().catch(() => {})
    })
  }

  return (
    <section id="videos" style={{ background: "#ffffff", padding: "60px 0" }}>
      <div className="W">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            marginBottom: 24,
          }}
        >
          <div>
            <h2
              style={{
                fontSize: "clamp(24px, 3vw, 32px)",
                fontWeight: 800,
                letterSpacing: "-0.02em",
                color: "#211c1d",
                margin: "0 0 4px",
              }}
            >
              CLASPO in Action
            </h2>
            <p style={{ fontSize: 14, color: "#70625a", margin: 0 }}>
              {displayItems.length} showcase {displayItems.length === 1 ? "item" : "items"}
            </p>
          </div>

          {videoCount > 0 && (
            <button
              type="button"
              onClick={toggleAllVideos}
              style={{
                background: "#d40027",
                color: "#ffffff",
                padding: "9px 18px",
                borderRadius: 6,
                fontSize: 13.5,
                fontWeight: 700,
              }}
            >
              {pausedAll ? "▶ Play videos" : "Ⅱ Pause videos"}
            </button>
          )}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(175px, 100%), 1fr))",
            gap: 14,
          }}
        >
          {displayItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveItem(item)}
              style={{
                position: "relative",
                aspectRatio: "9 / 16",
                borderRadius: 16,
                overflow: "hidden",
                background: "#211c1d",
                padding: 0,
                textAlign: "left",
                cursor: "pointer",
              }}
            >
              {item.mediaType === "image" ? (
                <img
                  src={item.mediaUrl}
                  alt={item.title}
                  loading="lazy"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    display: "block",
                  }}
                />
              ) : (
                <video
                  ref={(el) => {
                    videoRefs.current[item.id] = el
                  }}
                  src={item.mediaUrl}
                  poster={item.posterUrl}
                  autoPlay={!pausedAll}
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    display: "block",
                  }}
                />
              )}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: "linear-gradient(to top, rgba(33,28,29,0.85) 0%, transparent 45%)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "flex-end",
                  padding: 14,
                }}
              >
                {item.caption && (
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      color: "#ff99a3",
                      marginBottom: 4,
                    }}
                  >
                    {item.caption}
                  </span>
                )}
                <span style={{ fontSize: 14, fontWeight: 700, color: "#ffffff", lineHeight: 1.25 }}>
                  {item.title}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Media Lightbox Modal */}
      {activeItem && (
        <div
          onClick={() => setActiveItem(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.85)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 420,
              background: "#211c1d",
              borderRadius: 16,
              overflow: "hidden",
              color: "#ffffff",
            }}
          >
            <div style={{ position: "relative", aspectRatio: "9 / 16", maxHeight: "72vh", background: "#000" }}>
              {activeItem.mediaType === "image" ? (
                <img
                  src={activeItem.mediaUrl}
                  alt={activeItem.title}
                  style={{ width: "100%", height: "100%", objectFit: "contain" }}
                />
              ) : (
                <video
                  src={activeItem.mediaUrl}
                  controls
                  autoPlay
                  playsInline
                  style={{ width: "100%", height: "100%", objectFit: "contain" }}
                />
              )}
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                aria-label="Close media"
                style={{
                  position: "absolute",
                  top: 12,
                  right: 12,
                  width: 34,
                  height: 34,
                  borderRadius: "50%",
                  background: "rgba(255,255,255,0.2)",
                  color: "#ffffff",
                  fontSize: 16,
                }}
              >
                ✕
              </button>
            </div>
            <div style={{ padding: "16px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{activeItem.title}</div>
                {activeItem.caption && (
                  <div style={{ fontSize: 12.5, color: "rgba(255,255,255,0.72)" }}>{activeItem.caption}</div>
                )}
              </div>
              <Link
                href={activeItem.productHref || "/products"}
                onClick={() => setActiveItem(null)}
                style={{
                  background: "#d40027",
                  color: "#ffffff",
                  padding: "9px 16px",
                  borderRadius: 6,
                  fontSize: 13,
                  fontWeight: 700,
                  whiteSpace: "nowrap",
                }}
              >
                View product →
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
