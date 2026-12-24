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
import { MAX_ORDER_QTY_MESSAGE } from "@/lib/order-limits"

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

export default function ProductCard({ product }: ProductCardProps) {
  const router = useRouter()
  const { data: session } = useSession()
  const { addItem } = useCart()
  const { isInWishlist, toggleWishlist } = useWishlist()
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)
  const [limitError, setLimitError] = useState("")
  const [isHovered, setIsHovered] = useState(false)

  const isLiked = isInWishlist(product.handle || product.id)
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
        setLimitError(addResult.error || MAX_ORDER_QTY_MESSAGE)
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
    toggleWishlist(product.handle || product.id)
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
        </div>
      </Link>

      {/* Card Body */}
      <div className="ref-card-body">
        <Link href={href} prefetch={false} className="ref-card-title" title={product.name}>
          {product.name}
        </Link>

        {product.shortDescription && (
          <p className="ref-card-desc">{product.shortDescription}</p>
        )}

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
                    : "Add to Bag"}
          </button>
        </div>
        {limitError && (
          <p role="alert" style={{ margin: "6px 0 0", fontSize: 11.5, fontWeight: 700, color: "#DC2626", lineHeight: 1.3 }}>
            {limitError}
          </p>
        )}
      </div>

      <style jsx>{`
        .ref-card {
          background: #ffffff;
          border-radius: 12px;
          padding: 0 20px 20px;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          height: 100%;
          min-width: 0;
        }
        .ref-card-photo-link {
          display: block;
          margin: 0 -20px;
          position: relative;
          border-radius: 12px 12px 0 0;
          overflow: hidden;
        }
        .ref-card-photo {
          position: relative;
          width: 100%;
          aspect-ratio: 1.25;
          border-radius: 12px 12px 0 0;
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .ref-card-img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          object-position: 50% 50%;
          mix-blend-mode: multiply;
          transition: transform 0.28s ease;
          display: block;
        }
        .ref-card-pill {
          position: absolute;
          top: 12px;
          left: 12px;
          color: #ffffff;
          font-size: 11px;
          font-weight: 700;
          padding: 4px 9px;
          border-radius: 6px;
          z-index: 2;
        }
        .ref-card-heart {
          position: absolute;
          top: 12px;
          right: 12px;
          width: 36px;
          height: 36px;
          border-radius: 100%;
          background: #ffffff;
          border: none;
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 3;
          cursor: pointer;
        }
        .ref-card-body {
          padding-top: 14px;
          display: flex;
          flex-direction: column;
          flex: 1;
          min-width: 0;
        }
        .ref-card-title {
          font-size: 20px;
          font-weight: 700;
          letter-spacing: -0.035em;
          line-height: 1.25;
          color: #211c1d;
          margin-bottom: 6px;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .ref-card-desc {
          font-size: 13px;
          color: #51463f;
          line-height: 1.45;
          margin-bottom: 14px;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .ref-card-footer {
          margin-top: auto;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }
        .ref-card-price {
          font-size: 21px;
          font-weight: 700;
          line-height: 1.2;
        }
        .ref-card-mrp {
          font-size: 12.5px;
          color: #70625a;
          text-decoration: line-through;
        }
        .ref-card-btn {
          padding: 12px 22px;
          border-radius: 6px;
          border: none;
          font-size: 14px;
          font-weight: 700;
          white-space: nowrap;
          transition: background 0.15s ease;
        }
        @media (max-width: 850px) {
          .ref-card {
            padding: 0 10px 10px;
          }
          .ref-card-photo-link {
            margin: 0 -10px;
          }
          .ref-card-photo {
            aspect-ratio: 1;
          }
          .ref-card-heart {
            width: 30px;
            height: 30px;
            top: 8px;
            right: 8px;
          }
          .ref-card-pill {
            top: 8px;
            left: 8px;
            font-size: 10px;
            padding: 3px 7px;
          }
          .ref-card-body {
            padding-top: 10px;
          }
          .ref-card-title {
            font-size: 16px;
          }
          .ref-card-desc {
            display: none;
          }
          .ref-card-footer {
            flex-direction: column;
            align-items: stretch;
            gap: 8px;
          }
          .ref-card-price {
            font-size: 17px;
          }
          .ref-card-btn {
            width: 100%;
            padding: 10px 12px;
            font-size: 13.5px;
          }
        }
      `}</style>
    </article>
  )
}
