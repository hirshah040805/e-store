"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { buildLoginUrl, getCurrentRequestedPath } from "@/lib/auth-redirect"
import { useWishlist } from "@/context/wishlist-context"
import { useCart } from "@/context/cart-context"
import type { Product } from "@/lib/sheets"
import { formatPrice } from "@/lib/format"
import {
  getProductCardDisplayPricing,
  isProductOutOfStock,
  resolveDefaultWishlistColor,
} from "@/lib/pricing"
import BackButton from "@/components/BackButton"
import ClaspoLoader from "@/components/ClaspoLoader"

export default function WishlistClient({ products }: { products: Product[] }) {
  const router = useRouter()
  const { status } = useSession()
  const { wishlist, loading: wishlistLoading, removeFromWishlist } = useWishlist()
  const { items, addItem, updateQuantity } = useCart()
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [confirmRemoveProduct, setConfirmRemoveProduct] = useState<Product | null>(null)

  useEffect(() => {
    if (!feedbackMsg) return
    const timer = setTimeout(() => setFeedbackMsg(null), 5000)
    return () => clearTimeout(timer)
  }, [feedbackMsg])

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push(
        buildLoginUrl(
          getCurrentRequestedPath("/wishlist"),
          "Please log in to your CLASPO account to view your wishlist."
        )
      )
    }
  }, [status, router])

  const savedProducts = useMemo(() => {
    if (!wishlist.length) return []
    const set = new Set(wishlist)
    return products.filter(
      (p) =>
        (p.productId && set.has(p.productId)) ||
        set.has(p.handle) ||
        set.has(p.id) ||
        (p.slug && set.has(p.slug))
    )
  }, [products, wishlist])

  if (status === "loading" || wishlistLoading) {
    return <ClaspoLoader fullScreen message="Loading your wishlist…" />
  }

  if (status === "unauthenticated") {
    return null
  }

  const handleMoveToCart = (product: Product) => {
    const pricing = getProductCardDisplayPricing(product)
    if (pricing.allPacksUnavailable) {
      setFeedbackMsg({ type: "error", text: "This product is currently unavailable." })
      return
    }
    const colorResult = resolveDefaultWishlistColor(product)
    if (!colorResult.ok) {
      setFeedbackMsg({
        type: "error",
        text: colorResult.reason || "No available colour variants for this product.",
      })
      return
    }
    if (pricing.availablePacks.length > 1) {
      router.push(`/products/${product.handle || product.id}`)
      return
    }
    const singlePack = pricing.availablePacks.length === 1 ? pricing.availablePacks[0] : null
    const selectedColor = colorResult.color
    const stockCandidates = [product.stock, singlePack?.stock, selectedColor?.stock].filter(
      (s): s is number => typeof s === "number"
    )
    const effectiveStock = stockCandidates.length > 0 ? Math.min(...stockCandidates) : undefined

    const addResult = addItem({
      id: product.handle || product.id,
      productId: product.productId || product.id,
      name: product.name,
      price: pricing.sellingPrice,
      regularPrice: pricing.regularPrice,
      discountPrice: pricing.hasDiscount ? pricing.discountPrice : null,
      stock: effectiveStock,
      inStock: product.inStock,
      imageUrl: product.imageUrl || product.primaryImage || "",
      category: product.category,
      selectedColor: selectedColor
        ? { id: selectedColor.id, name: selectedColor.name, hex: selectedColor.hex }
        : null,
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

    if (!addResult.ok) {
      setFeedbackMsg({ type: "error", text: addResult.error || "Unable to add item to cart." })
      return
    }
    setFeedbackMsg({ type: "success", text: `Added "${product.name}" to cart.` })
  }

  return (
    <div style={{ minHeight: "80vh", background: "#FAFAFA", paddingTop: 120, paddingBottom: 80 }}>
      <div className="W">
        <div style={{ marginBottom: 20 }}>
          <BackButton fallbackRoute="/" />
        </div>

        <div style={{ marginBottom: 36, display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16 }}>
          <div>
            <div className="lbl" style={{ marginBottom: 10 }}>SAVED ITEMS</div>
            <h1 className="D3" style={{ margin: 0, color: "#17191C" }}>
              My Wishlist ({savedProducts.length})
            </h1>
          </div>

          <Link
            href="/products"
            className="btn"
            style={{
              background: "#FFFFFF",
              border: "1px solid #E5E5E5",
              color: "#17191C",
            }}
          >
            Browse All Products
          </Link>
        </div>

        {feedbackMsg && (
          <div
            role={feedbackMsg.type === "error" ? "alert" : "status"}
            style={{
              marginBottom: 20,
              padding: "12px 16px",
              borderRadius: 10,
              fontSize: 13.5,
              fontWeight: 600,
              background: feedbackMsg.type === "success" ? "#F0FDF4" : "#FEF2F2",
              border: `1px solid ${feedbackMsg.type === "success" ? "#BBF7D0" : "#FCA5A5"}`,
              color: feedbackMsg.type === "success" ? "#16A34A" : "#DC2626",
            }}
          >
            {feedbackMsg.text}
          </div>
        )}

        {savedProducts.length === 0 ? (
          <div
            style={{
              background: "#FFFFFF",
              border: "1px solid #E5E5E5",
              borderRadius: 16,
              padding: "64px 24px",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 36, marginBottom: 12, color: "#d40027" }}>♡</div>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: "#17191C", margin: "0 0 8px" }}>
              Your wishlist is empty
            </h2>
            <p style={{ color: "#747474", fontSize: 15, margin: "0 0 24px" }}>
              Save products you like by clicking the heart icon on any product card.
            </p>
            <Link href="/products" className="btn bp">
              Explore Products
            </Link>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(min(260px, 100%), 1fr))",
              gap: 24,
            }}
          >
            {savedProducts.map((product) => {
              const handle = product.handle || product.id
              const href = `/products/${handle}`
              const imgUrl = product.primaryImage || product.imageUrl?.split(",")[0]?.trim() || ""
              const cardPricing = getProductCardDisplayPricing(product)
              const hasDiscount = cardPricing.hasDiscount
              const displayPrice = cardPricing.sellingPrice
              const outOfStock = isProductOutOfStock(product)
              const singlePack = cardPricing.availablePacks.length === 1 ? cardPricing.availablePacks[0] : null
              const availableColors = Array.isArray(product.colors)
                ? product.colors.filter((c) => c.available !== false && (c.stock == null || c.stock > 0))
                : []
              const isMultiVariant = availableColors.length > 1 || cardPricing.availablePacks.length > 1
              const autoColor = availableColors.length === 1 ? availableColors[0] : null
              const singlePackKey = singlePack ? `${singlePack.id}_${singlePack.quantity}`.toLowerCase() : ""
              const autoColorKey = (autoColor?.name || "").trim().toLowerCase()
              const cartItem = !isMultiVariant
                ? items.find((i) => {
                    const pidMatch =
                      i.productId && (product.productId || product.id)
                        ? i.productId === (product.productId || product.id)
                        : i.id === handle
                    if (!pidMatch) return false
                    if ((i.selectedColor?.name || "").trim().toLowerCase() !== autoColorKey) return false
                    const itemPackKey = i.selectedPack ? `${i.selectedPack.id}_${i.selectedPack.quantity}`.toLowerCase() : ""
                    return itemPackKey === singlePackKey
                  })
                : undefined

              const handleWishlistQtyChange = (nextQty: number) => {
                if (!cartItem) return
                const res = updateQuantity(
                  cartItem.id,
                  nextQty,
                  autoColor?.name ?? null,
                  singlePack ? singlePackKey : ""
                )
                if (!res.ok) {
                  setFeedbackMsg({ type: "error", text: res.error || "Unable to update quantity." })
                }
              }

              return (
                <div
                  key={product.id}
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid #E5E5E5",
                    borderRadius: 12,
                    overflow: "hidden",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <Link
                    href={href}
                    style={{
                      display: "block",
                      aspectRatio: "4 / 3",
                      background: "#F5F5F5",
                      position: "relative",
                      overflow: "hidden",
                    }}
                  >
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={product.name}
                        style={{ width: "100%", height: "100%", objectFit: "contain", padding: 14, display: "block" }}
                      />
                    ) : (
                      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#747474", fontSize: 12 }}>
                        {product.name}
                      </div>
                    )}
                  </Link>

                  <div style={{ padding: 18, display: "flex", flexDirection: "column", flex: 1, gap: 10 }}>
                    <Link
                      href={href}
                      style={{
                        textDecoration: "none",
                        color: "#17191C",
                        fontSize: 15.5,
                        fontWeight: 700,
                        lineHeight: 1.35,
                      }}
                    >
                      {product.name}
                    </Link>

                    <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: "auto" }}>
                      <span style={{ fontSize: 18, fontWeight: 900, color: outOfStock ? "#747474" : "#17191C" }}>
                        {cardPricing.allPacksUnavailable
                          ? "Unavailable"
                          : displayPrice > 0
                            ? formatPrice(displayPrice)
                            : "Contact for Price"}
                      </span>
                      {hasDiscount && !cardPricing.allPacksUnavailable && (
                        <span style={{ fontSize: 13, color: "#9CA3AF", textDecoration: "line-through" }}>
                          {formatPrice(cardPricing.regularPrice)}
                        </span>
                      )}
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8, marginTop: 6, alignItems: "center" }}>
                      {cartItem && cartItem.quantity > 0 ? (
                        <div
                          style={{
                            height: 38,
                            borderRadius: 9999,
                            background: "#e11024",
                            color: "#FFFFFF",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            padding: "0 6px",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => handleWishlistQtyChange(cartItem.quantity - 1)}
                            aria-label="Decrease quantity"
                            style={{
                              width: 32,
                              height: "100%",
                              border: "none",
                              background: "transparent",
                              color: "#FFFFFF",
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
                          <span style={{ minWidth: 24, textAlign: "center", fontSize: 13.5, fontWeight: 800 }}>
                            {cartItem.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleWishlistQtyChange(cartItem.quantity + 1)}
                            aria-label="Increase quantity"
                            style={{
                              width: 32,
                              height: "100%",
                              border: "none",
                              background: "transparent",
                              color: "#FFFFFF",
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
                          onClick={() => handleMoveToCart(product)}
                          disabled={outOfStock}
                          style={{
                            height: 38,
                            padding: "0 14px",
                            borderRadius: 9999,
                            border: "none",
                            background: outOfStock ? "#F5F5F5" : "#d40027",
                            color: outOfStock ? "#747474" : "#FFFFFF",
                            fontSize: 13,
                            fontWeight: 700,
                            cursor: outOfStock ? "not-allowed" : "pointer",
                          }}
                        >
                          {outOfStock ? "Out of Stock" : isMultiVariant ? "Select Option" : "Add to Cart"}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setConfirmRemoveProduct(product)}
                        aria-label={`Remove ${product.name} from wishlist`}
                        title="Remove from Wishlist"
                        style={{
                          height: 38,
                          padding: "0 12px",
                          borderRadius: 6,
                          border: "1px solid #E5E5E5",
                          background: "#FFFFFF",
                          color: "#DC2626",
                          fontSize: 13,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {confirmRemoveProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wishlist-remove-title"
          onClick={() => setConfirmRemoveProduct(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(0, 0, 0, 0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 420,
              background: "#FFFFFF",
              borderRadius: 14,
              padding: 24,
              boxShadow: "0 20px 45px rgba(0, 0, 0, 0.18)",
              border: "1px solid #E5E5E5",
            }}
          >
            <h3
              id="wishlist-remove-title"
              style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 800, color: "#17191C" }}
            >
              Remove from Wishlist?
            </h3>
            <p style={{ margin: "0 0 20px", fontSize: 14, color: "#52525B", lineHeight: 1.5 }}>
              Are you sure you want to remove <strong>{confirmRemoveProduct.name}</strong> from your wishlist?
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                type="button"
                onClick={() => setConfirmRemoveProduct(null)}
                style={{
                  padding: "9px 16px",
                  borderRadius: 8,
                  border: "1px solid #E5E5E5",
                  background: "#FFFFFF",
                  color: "#17191C",
                  fontSize: 13.5,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetHandle = confirmRemoveProduct.handle || confirmRemoveProduct.id
                  removeFromWishlist(targetHandle)
                  if (confirmRemoveProduct.id !== targetHandle) {
                    removeFromWishlist(confirmRemoveProduct.id)
                  }
                  setFeedbackMsg({
                    type: "success",
                    text: `Removed "${confirmRemoveProduct.name}" from your wishlist.`,
                  })
                  setConfirmRemoveProduct(null)
                }}
                style={{
                  padding: "9px 16px",
                  borderRadius: 8,
                  border: "none",
                  background: "#d40027",
                  color: "#FFFFFF",
                  fontSize: 13.5,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
