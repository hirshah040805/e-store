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

export default function ProductCard({ product }: ProductCardProps) {
  const router = useRouter()
  const { data: session } = useSession()
  const { addItem } = useCart()
  const { isInWishlist, toggleWishlist } = useWishlist()
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)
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
      addItem({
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

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        background: "#ffffff",
        borderRadius: 12,
        border: isHovered ? "1px solid #d40027" : "1px solid #eadfe0",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        transition: "border-color 0.2s ease, transform 0.2s ease",
        transform: isHovered ? "translateY(-2px)" : "translateY(0)",
      }}
    >
      {/* Media Box (aspect-ratio 1.25 matching reference) */}
      <Link href={href} prefetch={false} style={{ position: "relative", display: "block" }}>
        <div
          style={{
            position: "relative",
            width: "100%",
            aspectRatio: "1.25",
            background: "#f9f6f6",
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {primaryImage ? (
            <Image
              src={primaryImage}
              alt={product.name}
              fill
              unoptimized
              sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw"
              style={{
                objectFit: "contain",
                padding: 18,
                transition: "transform 0.28s ease",
                transform: isHovered ? "scale(1.04)" : "scale(1)",
                filter: outOfStock ? "grayscale(70%)" : "none",
              }}
            />
          ) : (
            <span style={{ fontSize: 13, fontWeight: 700, color: "#70625a" }}>CLASPO</span>
          )}

          {/* Discount / Out-of-stock pill */}
          {(outOfStock || discountPercent > 0) && (
            <span
              style={{
                position: "absolute",
                top: 12,
                left: 12,
                background: outOfStock ? "#211c1d" : "#d40027",
                color: "#ffffff",
                fontSize: 11,
                fontWeight: 700,
                padding: "4px 9px",
                borderRadius: 6,
                zIndex: 2,
              }}
            >
              {outOfStock ? "Out of stock" : `Save ${discountPercent}%`}
            </span>
          )}

          {/* Wishlist Heart */}
          <button
            type="button"
            onClick={handleToggleWishlist}
            aria-label={isLiked ? "Remove from wishlist" : "Add to wishlist"}
            style={{
              position: "absolute",
              top: 12,
              right: 12,
              width: 34,
              height: 34,
              borderRadius: "50%",
              background: "#ffffff",
              border: "1px solid #eadfe0",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 3,
            }}
          >
            <HeartIcon filled={isLiked} />
          </button>
        </div>
      </Link>

      {/* Card Body */}
      <div style={{ padding: "16px 20px 20px", display: "flex", flexDirection: "column", flex: 1 }}>
        <div
          style={{
            fontSize: 11.5,
            fontWeight: 700,
            color: "#a5081a",
            textTransform: "uppercase",
            letterSpacing: "0.05em",
            marginBottom: 6,
          }}
        >
          {product.category || "Essentials"}
        </div>

        <Link
          href={href}
          prefetch={false}
          style={{
            fontSize: 16,
            fontWeight: 700,
            lineHeight: 1.35,
            color: "#211c1d",
            marginBottom: 6,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            minHeight: 43,
          }}
          title={product.name}
        >
          {product.name}
        </Link>

        {product.shortDescription && (
          <p
            style={{
              fontSize: 13,
              color: "#51463f",
              lineHeight: 1.45,
              marginBottom: 14,
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {product.shortDescription}
          </p>
        )}

        {/* Price & Action */}
        <div style={{ marginTop: "auto", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: outOfStock ? "#70625a" : "#211c1d" }}>
              {allPacksUnavailable ? "Unavailable" : hasPrice ? formatPrice(sellingPrice) : "Contact"}
            </div>
            {hasPrice && originalPrice > 0 && (
              <div style={{ fontSize: 12.5, color: "#70625a", textDecoration: "line-through" }}>
                {formatPrice(originalPrice)}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleAddToCart}
            disabled={adding || added || outOfStock}
            style={{
              padding: "10px 16px",
              borderRadius: 6,
              background: outOfStock ? "#f4f4f4" : added ? "#211c1d" : "#d40027",
              color: outOfStock ? "#70625a" : "#ffffff",
              fontSize: 13.5,
              fontWeight: 700,
              cursor: outOfStock ? "not-allowed" : "pointer",
              whiteSpace: "nowrap",
              transition: "background 0.15s ease",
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
      </div>
    </div>
  )
}
