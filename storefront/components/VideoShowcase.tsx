"use client"

import { useState, useRef } from "react"
import Link from "next/link"
import type { Product } from "@/lib/sheets"

interface VideoShowcaseProps {
  products?: Product[]
}

export default function VideoShowcase({ products = [] }: VideoShowcaseProps) {
  const [pausedAll, setPausedAll] = useState(false)
  const [activeProduct, setActiveProduct] = useState<Product | null>(null)
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({})

  const videoProducts = products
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
  if (videoProducts.length === 0) return null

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
              {videoProducts.length} product videos · 15 seconds each
            </p>
          </div>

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
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(175px, 100%), 1fr))",
            gap: 14,
          }}
        >
          {videoProducts.map((p) => {
            const key = p.id || p.handle
            const poster = p.primaryImage || ""
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveProduct(p)}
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
                <video
                  ref={(el) => {
                    videoRefs.current[key] = el
                  }}
                  src={p.primaryVideo}
                  poster={poster}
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
                    {p.category}
                  </span>
                  <span style={{ fontSize: 14, fontWeight: 700, color: "#ffffff", lineHeight: 1.25 }}>
                    {p.name}
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Video Lightbox Modal */}
      {activeProduct && (
        <div
          onClick={() => setActiveProduct(null)}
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
              <video
                src={activeProduct.primaryVideo}
                controls
                autoPlay
                playsInline
                style={{ width: "100%", height: "100%", objectFit: "contain" }}
              />
              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                aria-label="Close video"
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
                <div style={{ fontSize: 15, fontWeight: 700 }}>{activeProduct.name}</div>
                <div style={{ fontSize: 12.5, color: "rgba(255,255,255,0.72)" }}>{activeProduct.category}</div>
              </div>
              <Link
                href={`/products/${activeProduct.handle || activeProduct.slug || activeProduct.id}`}
                onClick={() => setActiveProduct(null)}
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
