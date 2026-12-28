"use client"

import { useState } from "react"
import type {
  Product,
  ProductDeepDive,
  ProductEditorialBanner,
  ProductMediaItem,
  ProductSocialReel,
} from "@/lib/sheets"

interface Props {
  currentProductId: string
  productName: string
  productImages: ProductMediaItem[]
  allProducts: Pick<Product, "productId" | "id" | "name">[]
  allBlogs?: { id?: string; blogId?: string; title: string; slug: string }[]
  banner: ProductEditorialBanner
  setBanner: (val: ProductEditorialBanner) => void
  deepDive: ProductDeepDive
  setDeepDive: (val: ProductDeepDive) => void
  reels: ProductSocialReel[]
  setReels: (val: ProductSocialReel[]) => void
  relatedIds: string[]
  setRelatedIds: (val: string[]) => void
}

export default function ProductMerchandisingSection({
  currentProductId,
  productName,
  productImages,
  allProducts,
  allBlogs = [],
  banner,
  setBanner,
  deepDive,
  setDeepDive,
  reels,
  setReels,
  relatedIds,
  setRelatedIds,
}: Props) {
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop")
  const [uploadingBanner, setUploadingBanner] = useState(false)
  const [uploadingReelIdx, setUploadingReelIdx] = useState<number | null>(null)
  const [uploadErr, setUploadErr] = useState("")

  const selectableProducts = allProducts.filter(
    (p) => (p.productId || p.id) !== currentProductId
  )

  const deepDiveCards = Array.isArray(deepDive.cards) ? deepDive.cards : []

  const toggleDeepDiveImage = (url: string) => {
    const existingIdx = deepDiveCards.findIndex((c) => c.imageUrl === url)
    if (existingIdx >= 0) {
      setDeepDive({
        ...deepDive,
        cards: deepDiveCards.filter((_, i) => i !== existingIdx),
      })
      return
    }
    if (deepDiveCards.length >= 3) return
    setDeepDive({
      ...deepDive,
      cards: [...deepDiveCards, { imageUrl: url, caption: "" }],
    })
  }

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

  const bannerBg = banner.bgColor || "#E9DDF8"
  const bannerText = banner.textColor || "#211c1d"
  const previewImg = banner.imageUrl || productImages[0]?.url || ""

  return (
    <div className="pm-card" style={{ padding: "24px 28px", marginTop: 24 }}>
      <div style={{ marginBottom: 18 }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "#d40027", textTransform: "uppercase" }}>
          PRODUCT PAGE CUSTOMIZATION
        </div>
        <h3 style={{ fontSize: 17, fontWeight: 800, color: "#17191C", margin: "4px 0 4px" }}>
          Banner, Deep Dive (3 Images), Social Reels &amp; You May Also Like
        </h3>
        <p style={{ fontSize: 13, color: "#6B7280", margin: 0 }}>
          Customize the product banner with live preview, pick 3 product images for Deep Dive, manage social reels, and select 3 recommended products.
        </p>
      </div>

      {uploadErr && (
        <div style={{ marginBottom: 14, padding: "10px 14px", borderRadius: 8, background: "#FEF2F2", border: "1px solid #FECACA", color: "#B91C1C", fontSize: 13 }}>
          {uploadErr}
        </div>
      )}

      {/* 1. Product Page Banner (with Live Desktop / Mobile Preview like Hero Banner) */}
      <div style={{ borderTop: "1px solid #E5E7EB", paddingTop: 18, marginBottom: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 10 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 800, color: "#17191C" }}>
              1. Live Product Banner Preview &amp; Editor
            </div>
            <div style={{ fontSize: 12, color: "#6B7280" }}>
              Updates immediately as you edit text, colours, or upload a banner image.
            </div>
          </div>
          <div style={{ display: "inline-flex", border: "1px solid #D1D5DB", borderRadius: 8, overflow: "hidden" }}>
            <button
              type="button"
              onClick={() => setPreviewMode("desktop")}
              style={{
                padding: "6px 12px",
                fontSize: 12,
                fontWeight: 700,
                border: "none",
                cursor: "pointer",
                background: previewMode === "desktop" ? "#111827" : "#FFFFFF",
                color: previewMode === "desktop" ? "#FFFFFF" : "#374151",
              }}
            >
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode("mobile")}
              style={{
                padding: "6px 12px",
                fontSize: 12,
                fontWeight: 700,
                border: "none",
                cursor: "pointer",
                background: previewMode === "mobile" ? "#111827" : "#FFFFFF",
                color: previewMode === "mobile" ? "#FFFFFF" : "#374151",
              }}
            >
              Mobile (375px)
            </button>
          </div>
        </div>

        {/* Live Preview Box */}
        <div
          style={{
            position: "relative",
            width: previewMode === "mobile" ? 375 : "100%",
            maxWidth: "100%",
            margin: previewMode === "mobile" ? "0 auto 16px" : "0 0 16px",
            minHeight: previewMode === "mobile" ? 260 : 250,
            borderRadius: 14,
            overflow: "hidden",
            background: bannerBg,
            border: "1px solid #E5E7EB",
            display: "flex",
            alignItems: "center",
          }}
        >
          {previewImg && (
            <img
              src={previewImg}
              alt="Banner preview"
              style={{
                position: "absolute",
                right: 0,
                top: 0,
                height: "100%",
                width: previewMode === "mobile" ? "100%" : "55%",
                objectFit: "cover",
                opacity: previewMode === "mobile" ? 0.35 : 1,
                pointerEvents: "none",
              }}
            />
          )}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                previewMode === "mobile"
                  ? `linear-gradient(180deg, ${bannerBg}ee 0%, ${bannerBg}aa 100%)`
                  : `linear-gradient(90deg, ${bannerBg} 0%, ${bannerBg} 42%, transparent 78%)`,
              pointerEvents: "none",
            }}
          />
          <div style={{ position: "relative", zIndex: 1, padding: "24px 28px", maxWidth: 460 }}>
            <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "0.14em", color: bannerText, opacity: 0.78, textTransform: "uppercase", marginBottom: 8 }}>
              {banner.eyebrow || `CLASPO BLOG / ${productName || "PRODUCT"}`}
            </div>
            <div style={{ fontSize: previewMode === "mobile" ? 22 : 28, fontWeight: 800, lineHeight: 1.08, color: bannerText, marginBottom: 16 }}>
              {banner.headline || `Get more out of your ${productName || "product"}`}
            </div>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "9px 18px",
                borderRadius: 8,
                background: "#d40027",
                color: "#FFFFFF",
                fontWeight: 700,
                fontSize: 13,
              }}
            >
              {banner.ctaLabel || "Read the guide"} &rarr;
            </span>
          </div>
        </div>

        {/* Banner Controls */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}>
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
              <select
                value={banner.ctaHref || "/blog"}
                onChange={(e) => setBanner({ ...banner, ctaHref: e.target.value })}
                style={{ width: "100%", padding: "9px 11px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13.5, background: "#FFFFFF" }}
              >
                <option value="/blog">All Blogs (/blog)</option>
                {allBlogs.map((b) => {
                  const href = `/blog/${b.slug}`
                  return (
                    <option key={b.blogId || b.id || b.slug} value={href}>
                      {b.title}
                    </option>
                  )
                })}
              </select>
            </div>
          </div>

          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 4 }}>
              Background &amp; Text Colour
            </label>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <input
                type="color"
                value={bannerBg}
                onChange={(e) => setBanner({ ...banner, bgColor: e.target.value })}
                title="Banner Background"
                style={{ width: 40, height: 36, borderRadius: 6, border: "1px solid #D1D5DB", padding: 2, cursor: "pointer" }}
              />
              <span style={{ fontSize: 12, color: "#6B7280" }}>Bg</span>
              <input
                type="color"
                value={bannerText}
                onChange={(e) => setBanner({ ...banner, textColor: e.target.value })}
                title="Banner Text"
                style={{ width: 40, height: 36, borderRadius: 6, border: "1px solid #D1D5DB", padding: 2, cursor: "pointer" }}
              />
              <span style={{ fontSize: 12, color: "#6B7280" }}>Text</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Deep Dive Section (Select exactly 3 from Product Images + Live Preview) */}
      <div style={{ borderTop: "1px solid #E5E7EB", paddingTop: 18, marginBottom: 24 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: "#17191C", marginBottom: 4 }}>
          2. Deep Dive Section ({deepDiveCards.length}/3 Images Selected)
        </div>
        <p style={{ fontSize: 12.5, color: "#6B7280", margin: "0 0 12px" }}>
          Click up to <strong>3 images</strong> from this product&apos;s uploaded images below, then add a caption for each.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12, marginBottom: 14 }}>
          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 4 }}>
              Deep Dive Headline
            </label>
            <input
              type="text"
              value={deepDive.title || ""}
              onChange={(e) => setDeepDive({ ...deepDive, title: e.target.value })}
              placeholder="One colour for each space."
              style={{ width: "100%", padding: "9px 11px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13.5 }}
            />
          </div>
          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 4 }}>
              Deep Dive Description
            </label>
            <input
              type="text"
              value={deepDive.body || ""}
              onChange={(e) => setDeepDive({ ...deepDive, body: e.target.value })}
              placeholder="Keep blue in the glove box and lilac in the kitchen..."
              style={{ width: "100%", padding: "9px 11px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13.5 }}
            />
          </div>
        </div>

        {/* Clickable Product Image Picker */}
        {productImages.length === 0 ? (
          <div style={{ padding: 14, borderRadius: 10, background: "#F9FAFB", border: "1px dashed #D1D5DB", fontSize: 13, color: "#6B7280" }}>
            No product images uploaded yet. Upload product images above first, then pick 3 here.
          </div>
        ) : (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
            {productImages.map((img, i) => {
              const selectedOrder = deepDiveCards.findIndex((c) => c.imageUrl === img.url)
              const isSelected = selectedOrder >= 0
              const disabled = !isSelected && deepDiveCards.length >= 3
              return (
                <button
                  key={`${img.url}-${i}`}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleDeepDiveImage(img.url)}
                  style={{
                    position: "relative",
                    width: 82,
                    height: 82,
                    borderRadius: 10,
                    overflow: "hidden",
                    padding: 0,
                    border: isSelected ? "2.5px solid #d40027" : "1px solid #D1D5DB",
                    opacity: disabled ? 0.45 : 1,
                    cursor: disabled ? "not-allowed" : "pointer",
                    background: "#F3F4F6",
                  }}
                >
                  <img src={img.url} alt={`Product ${i + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                  {isSelected && (
                    <span
                      style={{
                        position: "absolute",
                        top: 5,
                        right: 5,
                        width: 22,
                        height: 22,
                        borderRadius: "50%",
                        background: "#d40027",
                        color: "#FFFFFF",
                        fontSize: 11,
                        fontWeight: 800,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {selectedOrder + 1}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        )}

        {/* Selected 3 Cards: Captions + Live Preview */}
        {deepDiveCards.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
            {deepDiveCards.map((card, idx) => (
              <div key={card.imageUrl} style={{ background: "#F9FAFB", border: "1px solid #E5E7EB", borderRadius: 12, padding: 10 }}>
                <div style={{ position: "relative", aspectRatio: "1 / 1", borderRadius: 10, overflow: "hidden", marginBottom: 8 }}>
                  <img src={card.imageUrl} alt={card.caption || `Card ${idx + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                  <div style={{ position: "absolute", inset: "auto 0 0", background: "linear-gradient(transparent, rgba(0,0,0,0.75))", padding: "24% 8% 8%", color: "#FFFFFF", fontSize: 12.5, fontWeight: 700 }}>
                    {card.caption || `Card ${idx + 1} caption`}
                  </div>
                </div>
                <input
                  type="text"
                  value={card.caption}
                  onChange={(e) => {
                    const next = [...deepDiveCards]
                    next[idx] = { ...next[idx], caption: e.target.value }
                    setDeepDive({ ...deepDive, cards: next })
                  }}
                  placeholder={`Card #${idx + 1} caption`}
                  style={{ width: "100%", padding: "7px 9px", borderRadius: 7, border: "1px solid #D1D5DB", fontSize: 12.5 }}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Trending on Socials Videos */}
      <div style={{ borderTop: "1px solid #E5E7EB", paddingTop: 18, marginBottom: 22 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: "#17191C" }}>
            3. Trending on Socials Videos ({reels.length})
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

      {/* 4. You May Also Like (3 Product Dropdowns) */}
      <div style={{ borderTop: "1px solid #E5E7EB", paddingTop: 18 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: "#17191C", marginBottom: 10 }}>
          4. You May Also Like (Select 3 Products)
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
