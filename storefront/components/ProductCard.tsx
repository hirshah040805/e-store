"use client"

import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useState } from "react"
import { useSession } from "next-auth/react"
import { useCart } from "@/context/cart-context"
import { useWishlist } from "@/context/wishlist-context"
import type { Product } from "@/lib/sheets"
import { formatPrice } from "@/lib/format"
import { getProductCardDisplayPricing } from "@/lib/pricing"

interface ProductCardProps {
  product: Product
  index?: number
}

function HeartIcon({ filled }: { filled: boolean }) {
  if (filled) {
    return (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="#d40027" stroke="#d40027" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
    )
  }
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#51463f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  )
}

function ShareIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#51463f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
    </svg>
  )
}

function getPublicProductUrl(relativeHref: string): string {
  if (typeof window === "undefined") {
    return `https://www.claspo.store${relativeHref}`
  }
  const host = window.location.hostname.toLowerCase()
  if (host === "www.claspo.store" || host === "claspo.store") {
    return `https://www.claspo.store${relativeHref}`
  }
  if (host === "uat.claspo.store") {
    return `https://uat.claspo.store${relativeHref}`
  }
  return `${window.location.origin}${relativeHref}`
}

export default function ProductCard({ product }: ProductCardProps) {
  const router = useRouter()
  const { data: session } = useSession()
  const { items, addItem, updateQuantity } = useCart()
  const { isInWishlist, toggleWishlist } = useWishlist()
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)
  const [limitError, setLimitError] = useState("")
  const [isHovered, setIsHovered] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [copiedNotice, setCopiedNotice] = useState(false)

  const isLiked = isInWishlist([product.productId, product.id, product.handle, product.slug])
  const href = product.handle ? `/products/${product.handle}` : "/products"

  const isValidUrl = (url: string) => {
    if (!url || url === "-" || typeof url !== "string") return false
    if (url.startsWith("/")) return true
    try {
      new URL(url)
      return true
    } catch {
      return false
    }
  }

  let primaryImage: string | null = null
  if (product.primaryImage && isValidUrl(product.primaryImage)) {
    primaryImage = product.primaryImage
  } else if (product.imageUrl) {
    const list = product.imageUrl.split(",").map((u) => u.trim()).filter(isValidUrl)
    if (list.length > 0) primaryImage = list[0]
  } else if (Array.isArray(product.additionalImages) && product.additionalImages.length > 0) {
    const first = product.additionalImages[0]?.url
    if (first && isValidUrl(first)) primaryImage = first
  }

  const cardPricing = getProductCardDisplayPricing(product)
  const {
    regularPrice,
    discountPrice: parsedDiscount,
    sellingPrice,
    hasDiscount,
    discountPercent,
    hasPackOptions,
    availablePacks,
    allPacksUnavailable,
  } = cardPricing
  const singlePack = availablePacks.length === 1 ? availablePacks[0] : null

  const availableColors = Array.isArray(product.colors)
    ? product.colors.filter((c) => c.available !== false && (c.stock == null || c.stock > 0))
    : []
  const hasColorConfig = Array.isArray(product.colors) && product.colors.length > 0
  const allColorsUnavailable = hasColorConfig && availableColors.length === 0
  const effectivePassiveStock =
    singlePack && singlePack.stock != null
      ? singlePack.stock
      : hasColorConfig && availableColors.length === 1 && availableColors[0].stock != null
        ? availableColors[0].stock
        : product.stock
  const outOfStock =
    product.inStock === false ||
    allPacksUnavailable ||
    allColorsUnavailable ||
    (!hasPackOptions && effectivePassiveStock !== undefined && effectivePassiveStock <= 0)

  const originalPrice = hasDiscount ? regularPrice : 0
  const hasPrice = !allPacksUnavailable && sellingPrice > 0

  const isSingleVariantCard = availableColors.length <= 1 && availablePacks.length <= 1
  const autoColor = availableColors.length === 1 ? availableColors[0] : null
  const singlePackKey = singlePack ? `${singlePack.id}_${singlePack.quantity}`.toLowerCase() : ""
  const autoColorKey = (autoColor?.name || "").trim().toLowerCase()
  const cartItem = isSingleVariantCard
    ? items.find((i) => {
        const pidMatch =
          i.productId && (product.productId || product.id)
            ? i.productId === (product.productId || product.id)
            : i.id === (product.handle || product.id)
        if (!pidMatch) return false
        if ((i.selectedColor?.name || "").trim().toLowerCase() !== autoColorKey) return false
        const itemPackKey = i.selectedPack ? `${i.selectedPack.id}_${i.selectedPack.quantity}`.toLowerCase() : ""
        return itemPackKey === singlePackKey
      })
    : undefined

  const handleCardQtyChange = useCallback(
    (e: React.MouseEvent, nextQty: number) => {
      e.preventDefault()
      e.stopPropagation()
      if (!cartItem) return
      const res = updateQuantity(
        cartItem.id,
        nextQty,
        autoColor?.name ?? null,
        singlePack ? singlePackKey : ""
      )
      if (nextQty < 1) {
        setAdded(false)
      }
      if (!res.ok) {
        setLimitError(res.error || "Unable to update quantity.")
        setTimeout(() => setLimitError(""), 3500)
      } else {
        setLimitError("")
      }
    },
    [autoColor?.name, cartItem, singlePack, singlePackKey, updateQuantity]
  )

  const handleAddToCart = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()

      if (availableColors.length > 1 || availablePacks.length > 1) {
        router.push(href)
        return
      }

      if (!session?.user) {
        const message = "Please log in to your CLASPO account to add products to your cart."
        router.push(`/login?callbackUrl=${encodeURIComponent(href)}&message=${encodeURIComponent(message)}`)
        return
      }

      const autoColor = availableColors.length === 1 ? availableColors[0] : null

      setAdding(true)
      const addResult = addItem({
        id: product.handle || product.id,
        productId: product.productId || product.id,
        name: product.name,
        price: sellingPrice,
        regularPrice,
        discountPrice: hasDiscount ? parsedDiscount : null,
        gstRate: singlePack?.gstRate ?? product.gstRate ?? 0,
        stock:
          singlePack?.stock != null
            ? singlePack.stock
            : autoColor?.stock != null
              ? autoColor.stock
              : product.stock,
        inStock: product.inStock,
        imageUrl: primaryImage || "",
        category: product.category,
        selectedColor: autoColor ? { id: autoColor.id, name: autoColor.name, hex: autoColor.hex } : null,
        selectedPack: singlePack
          ? {
              id: singlePack.id,
              quantity: singlePack.quantity,
              label: singlePack.label,
              price: singlePack.price,
              discountPrice: singlePack.discountPrice ?? null,
            }
          : null,
      })
      setAdding(false)
      if (!addResult.ok) {
        setLimitError(addResult.error || "Unable to add item to cart.")
        setTimeout(() => setLimitError(""), 3500)
        return
      }
      setLimitError("")
      setAdded(true)
      setTimeout(() => setAdded(false), 2000)
    },
    [
      addItem,
      availableColors,
      availablePacks.length,
      singlePack,
      product,
      session,
      router,
      href,
      sellingPrice,
      regularPrice,
      hasDiscount,
      parsedDiscount,
      primaryImage,
    ]
  )

  const handleToggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    toggleWishlist(product.productId || product.handle || product.id, [
      product.handle,
      product.id,
      product.slug,
    ])
  }

  const shareUrl = getPublicProductUrl(href)
  const shareText = `Check out ${product.name} from CLASPO!`

  const handleShareClick = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: product.name,
          text: shareText,
          url: shareUrl,
        })
        return
      } catch (err: any) {
        if (err?.name === "AbortError") return
      }
    }

    setCopiedNotice(false)
    setShareOpen((prev) => !prev)
  }

  const handleCopyShareLink = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl)
      } else {
        const ta = document.createElement("textarea")
        ta.value = shareUrl
        ta.style.position = "fixed"
        ta.style.opacity = "0"
        document.body.appendChild(ta)
        ta.select()
        document.execCommand("copy")
        document.body.removeChild(ta)
      }
      setCopiedNotice(true)
      setTimeout(() => {
        setCopiedNotice(false)
        setShareOpen(false)
      }, 1500)
    } catch {
      setShareOpen(false)
    }
  }

  const STAGE_COLORS = ["#f3effa", "#fff3ed", "#edfaff", "#f2f2f2", "#f1f5fa", "#f6f4ef"]
  const stageBg = STAGE_COLORS[(product.name.length + (product.category?.length || 0)) % STAGE_COLORS.length]

  return (
    <article
      className="ref-card"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Media Box (Desktop 1.25, Mobile 1:1, 79% contained image matching reference) */}
      <Link href={href} prefetch={false} className="ref-card-photo-link">
        <div className="ref-card-photo" style={{ background: stageBg }}>
          {primaryImage ? (
            <img
              src={primaryImage}
              alt={product.name}
              className="ref-card-img"
              style={{
                transform: isHovered ? "scale(1.04)" : "scale(1)",
                filter: outOfStock ? "grayscale(70%)" : "none",
              }}
            />
          ) : (
            <span style={{ fontSize: 13, fontWeight: 700, color: "#70625a" }}>CLASPO</span>
          )}

          {/* Out-of-stock pill */}
          {outOfStock && (
            <span className="ref-card-pill" style={{ background: "#211c1d" }}>
              Out of stock
            </span>
          )}

          {/* Wishlist Heart */}
          <button
            type="button"
            onClick={handleToggleWishlist}
            aria-label={isLiked ? "Remove from wishlist" : "Add to wishlist"}
            className="ref-card-heart"
          >
            <HeartIcon filled={isLiked} />
          </button>

          {/* Share Product */}
          <button
            type="button"
            onClick={handleShareClick}
            aria-label={`Share ${product.name}`}
            title="Share product"
            className="ref-card-share"
          >
            <ShareIcon />
          </button>

          {shareOpen && (
            <div
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
              }}
              role="dialog"
              aria-label={`Share ${product.name}`}
              style={{
                position: "absolute",
                top: 96,
                right: 12,
                zIndex: 10,
                background: "#ffffff",
                border: "1px solid #e5e7eb",
                borderRadius: 10,
                boxShadow: "0 10px 24px rgba(0,0,0,0.14)",
                padding: 8,
                minWidth: 168,
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  e.stopPropagation()
                  setShareOpen(false)
                }}
                style={{
                  padding: "7px 10px",
                  borderRadius: 6,
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: "#15803d",
                  textDecoration: "none",
                  background: "#f0fdf4",
                }}
              >
                Share on WhatsApp
              </a>
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  e.stopPropagation()
                  setShareOpen(false)
                }}
                style={{
                  padding: "7px 10px",
                  borderRadius: 6,
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: "#1d4ed8",
                  textDecoration: "none",
                  background: "#eff6ff",
                }}
              >
                Share on Facebook
              </a>
              <button
                type="button"
                onClick={handleCopyShareLink}
                style={{
                  padding: "7px 10px",
                  borderRadius: 6,
                  border: "none",
                  textAlign: "left",
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: copiedNotice ? "#15803d" : "#111827",
                  background: "#f3f4f6",
                  cursor: "pointer",
                }}
              >
                {copiedNotice ? "✓ Link Copied!" : "Copy Link"}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  setShareOpen(false)
                }}
                style={{
                  padding: "5px 10px",
                  borderRadius: 6,
                  border: "none",
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: "#6b7280",
                  background: "transparent",
                  cursor: "pointer",
                }}
              >
                Close
              </button>
            </div>
          )}
        </div>
      </Link>

      {/* Card Body */}
      <div className="ref-card-body">
        <Link href={href} prefetch={false} className="ref-card-title" title={product.name}>
          <b>{product.name}</b>
        </Link>
        {/* Price & Action */}
        <div className="ref-card-footer">
          <div>
            <div className="ref-card-price" style={{ color: outOfStock ? "#70625a" : "#211c1d" }}>
              {allPacksUnavailable ? "Unavailable" : hasPrice ? formatPrice(sellingPrice) : "Contact"}
            </div>
            {hasPrice && originalPrice > 0 && (
              <div className="ref-card-mrp">{formatPrice(originalPrice)}</div>
            )}
          </div>

          {cartItem && !outOfStock ? (
            <div
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                borderRadius: 999,
                background: "#e11024",
                color: "#ffffff",
                overflow: "hidden",
                height: 36,
              }}
              aria-label={`Quantity in cart for ${product.name}`}
            >
              <button
                type="button"
                onClick={(e) => handleCardQtyChange(e, cartItem.quantity - 1)}
                aria-label="Decrease quantity"
                style={{
                  width: 32,
                  height: "100%",
                  border: "none",
                  background: "transparent",
                  color: "#ffffff",
                  fontSize: 16,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                −
              </button>
              <span
                style={{
                  minWidth: 24,
                  textAlign: "center",
                  fontSize: 13.5,
                  fontWeight: 800,
                }}
              >
                {cartItem.quantity}
              </span>
              <button
                type="button"
                onClick={(e) => handleCardQtyChange(e, cartItem.quantity + 1)}
                aria-label="Increase quantity"
                style={{
                  width: 32,
                  height: "100%",
                  border: "none",
                  background: "transparent",
                  color: "#ffffff",
                  fontSize: 16,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                +
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={adding || added || outOfStock}
              className="ref-card-btn"
              style={{
                background: outOfStock ? "#f4f4f4" : added ? "#211c1d" : "#e11024",
                color: outOfStock ? "#70625a" : "#ffffff",
                cursor: outOfStock ? "not-allowed" : "pointer",
              }}
            >
              {outOfStock
                ? "Out of Stock"
                : added
                  ? "✓ Added"
                  : adding
                    ? "Adding…"
                    : availableColors.length > 1 || availablePacks.length > 1
                      ? "Select Option"
                      : "Add to Cart"}
            </button>
          )}
        </div>
        {limitError && (
          <p role="alert" style={{ margin: "6px 0 0", fontSize: 11.5, fontWeight: 700, color: "#DC2626", lineHeight: 1.3 }}>
            {limitError}
          </p>
        )}
      </div>
    </article>
  )
}
