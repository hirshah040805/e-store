"use client"

import { useState } from "react"
import type { Product, ProductEditorialBanner, ProductSocialReel } from "@/lib/sheets"

interface Props {
  currentProductId: string
  allProducts: Pick<Product, "productId" | "id" | "name">[]
  banner: ProductEditorialBanner
  setBanner: (val: ProductEditorialBanner) => void
  reels: ProductSocialReel[]
  setReels: (val: ProductSocialReel[]) => void
  relatedIds: string[]
  setRelatedIds: (val: string[]) => void
}

export default function ProductMerchandisingSection({
  currentProductId,
  allProducts,
  banner,
  setBanner,
  reels,
  setReels,
  relatedIds,
  setRelatedIds,
}: Props) {
  const [uploadingBanner, setUploadingBanner] = useState(false)
  const [uploadingReelIdx, setUploadingReelIdx] = useState<number | null>(null)
  const [uploadErr, setUploadErr] = useState("")

  const selectableProducts = allProducts.filter(
    (p) => (p.productId || p.id) !== currentProductId
  )

  const uploadMediaFile = async (file: File): Promise<string | null> => {
    setUploadErr("")
    try {
      const fd = new FormData()
      fd.append("file", file)
      fd.append("productId", currentProductId)
      const res = await fetch("/api/product-manager/upload", { method: "POST", body: fd })
      const data = await res.json()
      const uploadedUrl = data?.media?.url || data?.url
      if (!res.ok || !uploadedUrl) throw new Error(data?.error || "Upload failed")
      return String(uploadedUrl)
    } catch (e: unknown) {
      setUploadErr(e instanceof Error ? e.message : "Upload failed")
      return null
    }
  }

  return (
    <div className="pm-card" style={{ padding: "24px 28px", marginTop: 24 }}>
      <div style={{ marginBottom: 18 }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "#d40027", textTransform: "uppercase" }}>
          PRODUCT PAGE CUSTOMIZATION
        </div>
        <h3 style={{ fontSize: 17, fontWeight: 800, color: "#17191C", margin: "4px 0 4px" }}>
          Banner, Social Reels &amp; You May Also Like
        </h3>
        <p style={{ fontSize: 13, color: "#6B7280", margin: 0 }}>
          Customize the editorial banner, &ldquo;Trending on socials&rdquo; videos, and 3 recommended products shown on this product&apos;s page.
        </p>
      </div>

      {uploadErr && (
        <div style={{ marginBottom: 14, padding: "10px 14px", borderRadius: 8, background: "#FEF2F2", border: "1px solid #FECACA", color: "#B91C1C", fontSize: 13 }}>
          {uploadErr}
        </div>
      )}

      {/* 1. Product Page Banner */}
      <div style={{ borderTop: "1px solid #E5E7EB", paddingTop: 18, marginBottom: 22 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: "#17191C", marginBottom: 12 }}>
          1. Product Page Banner
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 4 }}>
              Banner Image URL
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                type="text"
                value={banner.imageUrl || ""}
                onChange={(e) => setBanner({ ...banner, imageUrl: e.target.value })}
                placeholder="/gallery/0-13.webp or https://..."
                style={{ flex: 1, padding: "9px 11px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13.5 }}
              />
              <label
                style={{
                  padding: "9px 12px",
                  borderRadius: 8,
                  background: "#F3F4F6",
                  border: "1px solid #D1D5DB",
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {uploadingBanner ? "..." : "Upload"}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    setUploadingBanner(true)
                    const url = await uploadMediaFile(f)
                    if (url) setBanner({ ...banner, imageUrl: url })
                    setUploadingBanner(false)
                    e.target.value = ""
                  }}
                />
              </label>
            </div>
          </div>

          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 4 }}>
              Banner Headline
            </label>
            <input
              type="text"
              value={banner.headline || ""}
              onChange={(e) => setBanner({ ...banner, headline: e.target.value })}
              placeholder="One cloth for the kitchen, one for the car"
              style={{ width: "100%", padding: "9px 11px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13.5 }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 4 }}>
              Eyebrow Text (optional)
            </label>
            <input
              type="text"
              value={banner.eyebrow || ""}
              onChange={(e) => setBanner({ ...banner, eyebrow: e.target.value })}
              placeholder="CLASPO BLOG / CORAL FLEECE"
              style={{ width: "100%", padding: "9px 11px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13.5 }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 4 }}>
              Button Label &amp; Link
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <input
                type="text"
                value={banner.ctaLabel || ""}
                onChange={(e) => setBanner({ ...banner, ctaLabel: e.target.value })}
                placeholder="Read the guide"
                style={{ width: "100%", padding: "9px 11px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13.5 }}
              />
              <input
                type="text"
                value={banner.ctaHref || ""}
                onChange={(e) => setBanner({ ...banner, ctaHref: e.target.value })}
                placeholder="/blog"
                style={{ width: "100%", padding: "9px 11px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13.5 }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. Trending on Socials Videos */}
      <div style={{ borderTop: "1px solid #E5E7EB", paddingTop: 18, marginBottom: 22 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: "#17191C" }}>
            2. Trending on Socials Videos ({reels.length})
          </div>
          <button
            type="button"
            onClick={() => setReels([...reels, { preview: "", video: "", label: "" }])}
            className="pm-btn pm-btn-secondary"
            style={{ padding: "6px 12px", fontSize: 12.5 }}
          >
            + Add Reel Video
          </button>
        </div>

        {reels.length === 0 ? (
          <div style={{ fontSize: 13, color: "#6B7280" }}>
            Using default reels for this product. Click &ldquo;+ Add Reel Video&rdquo; to override or add custom videos.
          </div>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {reels.map((r, idx) => (
              <div
                key={idx}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr 160px auto",
                  gap: 8,
                  alignItems: "center",
                  background: "#F9FAFB",
                  border: "1px solid #E5E7EB",
                  borderRadius: 10,
                  padding: 10,
                }}
              >
                <input
                  type="text"
                  value={r.preview}
                  onChange={(e) => {
                    const next = [...reels]
                    next[idx] = { ...next[idx], preview: e.target.value, video: next[idx].video || e.target.value }
                    setReels(next)
                  }}
                  placeholder="Preview video URL (/films/...)"
                  style={{ padding: "8px 10px", borderRadius: 7, border: "1px solid #D1D5DB", fontSize: 13 }}
                />
                <input
                  type="text"
                  value={r.video}
                  onChange={(e) => {
                    const next = [...reels]
                    next[idx] = { ...next[idx], video: e.target.value }
                    setReels(next)
                  }}
                  placeholder="Full video URL (/films/...)"
                  style={{ padding: "8px 10px", borderRadius: 7, border: "1px solid #D1D5DB", fontSize: 13 }}
                />
                <input
                  type="text"
                  value={r.label || ""}
                  onChange={(e) => {
                    const next = [...reels]
                    next[idx] = { ...next[idx], label: e.target.value }
                    setReels(next)
                  }}
                  placeholder="Label (optional)"
                  style={{ padding: "8px 10px", borderRadius: 7, border: "1px solid #D1D5DB", fontSize: 13 }}
                />
                <div style={{ display: "flex", gap: 6 }}>
                  <label
                    style={{
                      padding: "7px 10px",
                      borderRadius: 7,
                      background: "#FFFFFF",
                      border: "1px solid #D1D5DB",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {uploadingReelIdx === idx ? "..." : "Upload"}
                    <input
                      type="file"
                      accept="video/*"
                      hidden
                      onChange={async (e) => {
                        const f = e.target.files?.[0]
                        if (!f) return
                        setUploadingReelIdx(idx)
                        const url = await uploadMediaFile(f)
                        if (url) {
                          const next = [...reels]
                          next[idx] = { ...next[idx], preview: url, video: url }
                          setReels(next)
                        }
                        setUploadingReelIdx(null)
                        e.target.value = ""
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setReels(reels.filter((_, i) => i !== idx))}
                    style={{
                      padding: "7px 10px",
                      borderRadius: 7,
                      background: "#FEF2F2",
                      border: "1px solid #FECACA",
                      color: "#DC2626",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. You May Also Like (3 Product Dropdowns) */}
      <div style={{ borderTop: "1px solid #E5E7EB", paddingTop: 18 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: "#17191C", marginBottom: 10 }}>
          3. You May Also Like (Select 3 Products)
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          {[0, 1, 2].map((slot) => (
            <div key={slot}>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 4 }}>
                Recommended Product #{slot + 1}
              </label>
              <select
                value={relatedIds[slot] || ""}
                onChange={(e) => {
                  const next = [relatedIds[0] || "", relatedIds[1] || "", relatedIds[2] || ""]
                  next[slot] = e.target.value
                  setRelatedIds(next.filter(Boolean))
                }}
                style={{ width: "100%", padding: "9px 11px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13.5, background: "#FFFFFF" }}
              >
                <option value="">Auto-select (Default)</option>
                {selectableProducts.map((p) => {
                  const pid = p.productId || p.id
                  return (
                    <option key={pid} value={pid}>
                      {p.name}
                    </option>
                  )
                })}
              </select>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
