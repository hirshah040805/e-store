"use client"

/**
 * @file CartClient.tsx
 * @description Manages the shopping cart user interface with live server synchronization.
 */

import { useEffect, useState, useCallback, useRef } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { useCart, type CartItem } from "@/context/cart-context"
import { useWishlist } from "@/context/wishlist-context"
import { formatPrice } from "@/lib/format"
import type { CustomerAddressRecord } from "@/lib/db/addresses"
import { buildLoginUrl, getCurrentRequestedPath } from "@/lib/auth-redirect"
import BackButton from "@/components/BackButton"
import ClaspoLoader from "@/components/ClaspoLoader"
import FreeShippingBanner from "@/components/FreeShippingBanner"

function ArrowIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12,5 19,12 12,19" />
    </svg>
  )
}

function CartQtyInput({
  quantity,
  disabled,
  onCommitQty,
}: {
  quantity: number
  disabled: boolean
  onCommitQty: (nextQty: number) => boolean
}) {
  const [draft, setDraft] = useState(String(quantity))

  useEffect(() => {
    setDraft(String(quantity))
  }, [quantity])

  const commit = () => {
    if (draft.trim() === "") {
      setDraft(String(quantity))
      return
    }
    const parsed = Number(draft)
    if (!Number.isFinite(parsed)) {
      setDraft(String(quantity))
      return
    }
    if (parsed !== quantity) {
      const ok = onCommitQty(Math.floor(parsed))
      if (!ok) setDraft(String(quantity))
    }
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label="Item quantity"
      disabled={disabled}
      value={draft}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "").slice(0, 4)
        setDraft(digits)
        if (digits !== "") {
          const parsed = Number(digits)
          if (parsed >= 1 && parsed !== quantity) {
            const ok = onCommitQty(parsed)
            if (!ok) setDraft(String(quantity))
          }
        }
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.currentTarget.blur()
        }
      }}
      style={{
        fontFamily: "var(--font-sora)",
        fontWeight: 700,
        fontSize: 14,
        width: Math.max(28, draft.length * 9 + 10),
        textAlign: "center",
        color: "#17191C",
        border: "none",
        outline: "none",
        background: "transparent",
        padding: 0,
        cursor: disabled ? "not-allowed" : "text",
      }}
    />
  )
}

function MinusIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="5" y1="12" x2="19" y2="12" /></svg>
}

function PlusIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
}

function TrashIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>
}

export default function CartClient() {
  const router = useRouter()
  const { status } = useSession()
  const {
    items,
    loading,
    syncing,
    subtotal,
    taxableSubtotal,
    gstAmount,
    totalWithGst,
    priceChanges,
    stockAdjustments,
    hasUnavailableItems,
    priceChangeConfirmed,
    confirmPriceChanges,
    syncCart,
    removeItem,
    updateQuantity,
  } = useCart()
  const { isInWishlist, addToWishlist } = useWishlist()
  const [pendingRemoval, setPendingRemoval] = useState<{ item: CartItem; packKey: string } | null>(null)
  const [movingToWishlist, setMovingToWishlist] = useState(false)
  const [wishlistNotice, setWishlistNotice] = useState<{ type: "success" | "error"; text: string } | null>(null)

  useEffect(() => {
    if (!wishlistNotice) return
    const timer = setTimeout(() => setWishlistNotice(null), 5000)
    return () => clearTimeout(timer)
  }, [wishlistNotice])

  // Delhivery Shipping Calculation State
  const [qtyError, setQtyError] = useState("")
  const [deliveryPincode, setDeliveryPincode] = useState("")
  const [savedDeliveryAddresses, setSavedDeliveryAddresses] = useState<CustomerAddressRecord[]>([])
  const [addressesLoading, setAddressesLoading] = useState(false)
  const [selectedAddressId, setSelectedAddressId] = useState<string | "manual" | null>(null)
  const pincodeInputRef = useRef<HTMLInputElement | null>(null)
  const [shippingCharge, setShippingCharge] = useState<number | null>(null)
  const [shippingLoading, setShippingLoading] = useState(false)
  const [shippingError, setShippingError] = useState<string | null>(null)
  const [shippingDetails, setShippingDetails] = useState<{
    chargeableWeightGrams?: number
    dimensions?: { length: number; width: number; height: number }
    city?: string
    state?: string
  } | null>(null)

  // Load saved delivery pincode on mount
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("claspo_delivery_pincode") || localStorage.getItem("claspo_delivery_pincode")
      if (saved && /^[1-9][0-9]{5}$/.test(saved)) {
        setDeliveryPincode(saved)
      }
    } catch {}
  }, [])

  // Fetch authenticated customer's saved delivery addresses from PostgreSQL
  useEffect(() => {
    if (status !== "authenticated") {
      setSavedDeliveryAddresses([])
      return
    }
    let active = true
    setAddressesLoading(true)
    fetch("/api/customer/addresses", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return
        const list: CustomerAddressRecord[] = Array.isArray(data.delivery) ? data.delivery : []
        setSavedDeliveryAddresses(list)
        if (list.length > 0) {
          let storedAddrId = ""
          try {
            storedAddrId = sessionStorage.getItem("claspo_selected_delivery_address_id") || ""
          } catch {}
          const preferred =
            list.find((a) => a.id === storedAddrId) ||
            list.find((a) => a.isDefault) ||
            list[0]
          if (preferred && /^[1-9][0-9]{5}$/.test(preferred.pincode)) {
            setSelectedAddressId((prev) => prev ?? preferred.id)
            setDeliveryPincode((prev) => prev || preferred.pincode)
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAddressesLoading(false)
      })
    return () => {
      active = false
    }
  }, [status])

  // Live Delhivery rate calculation when valid 6-digit PIN code or cart items/quantities change
  useEffect(() => {
    const cleanPin = deliveryPincode.trim()
    if (!/^[1-9][0-9]{5}$/.test(cleanPin)) {
      setShippingCharge(null)
      setShippingError(null)
      setShippingDetails(null)
      return
    }

    if (items.length === 0 || subtotal <= 0) {
      setShippingCharge(null)
      setShippingError(null)
      setShippingDetails(null)
      return
    }

    let active = true
    const timer = setTimeout(async () => {
      setShippingLoading(true)
      setShippingError(null)

      try {
        const res = await fetch("/api/shipping/calculate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pincode: cleanPin,
            items: items.map((i) => ({
              productId: i.productId || i.id,
              handle: i.id,
              quantity: i.quantity,
              selectedPack: i.selectedPack
                ? { id: i.selectedPack.id, quantity: i.selectedPack.quantity, label: i.selectedPack.label }
                : null,
            })),
          }),
        })

        const data = await res.json()
        if (!active) return

        if (!res.ok || !data.success) {
          setShippingCharge(null)
          setShippingDetails(null)
          setShippingError(data.error || "Unable to calculate shipping charges. Please try again.")
        } else {
          setShippingCharge(data.shippingCharge)
          setShippingDetails({
            chargeableWeightGrams: data.chargeableWeightGrams,
            dimensions: data.dimensions,
            city: data.city,
            state: data.state,
          })
          setShippingError(null)
          if (selectedAddressId !== "manual") {
            try {
              sessionStorage.setItem("claspo_delivery_pincode", cleanPin)
              localStorage.setItem("claspo_delivery_pincode", cleanPin)
            } catch {}
          }
        }
      } catch {
        if (!active) return
        setShippingCharge(null)
        setShippingDetails(null)
        setShippingError("Unable to calculate shipping charges. Please try again.")
      } finally {
        if (active) setShippingLoading(false)
      }
    }, 400)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [deliveryPincode, items, subtotal])

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push(
        buildLoginUrl(
          getCurrentRequestedPath("/cart"),
          "Please log in to your CLASPO account to view your cart."
        )
      )
    } else if (status === "authenticated") {
      void syncCart()
    }
  }, [status, router, syncCart])

  if (status === "loading" || loading) {
    return <ClaspoLoader fullScreen message="Loading your cart…" />
  }

  if (status === "unauthenticated") {
    return null
  }

  const isEmpty = items.length === 0
  const changedIds = new Set(priceChanges.map((c) => c.id))
  const checkoutBlocked = syncing || hasUnavailableItems || !priceChangeConfirmed || subtotal <= 0

  return (
    <div className="cart-page">
      <div className="W">
        <div style={{ marginBottom: 20 }}>
          <BackButton fallbackRoute="/" />
        </div>

        <div style={{ marginBottom: 24, display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 12 }}>
          <div>
            <div className="lbl" style={{ marginBottom: 12 }}>YOUR CART</div>
            <h1 className="D3">Shopping Cart</h1>
          </div>
          {syncing && (
            <span style={{ fontSize: 13, color: "#747474", fontWeight: 600 }}>
              Syncing latest prices &amp; stock…
            </span>
          )}
        </div>

        <FreeShippingBanner variant="cart" eligibleAmount={totalWithGst} />

        {wishlistNotice && (
          <div
            role={wishlistNotice.type === "error" ? "alert" : "status"}
            style={{
              marginBottom: 20,
              padding: "12px 16px",
              borderRadius: 10,
              background: wishlistNotice.type === "success" ? "#F0FDF4" : "#FEF2F2",
              border: `1px solid ${wishlistNotice.type === "success" ? "#BBF7D0" : "#FCA5A5"}`,
              color: wishlistNotice.type === "success" ? "#15803D" : "#DC2626",
              fontSize: 13.5,
              fontWeight: 700,
            }}
          >
            {wishlistNotice.text}
          </div>
        )}

        {/* Price Change Notification Banner */}
        {priceChanges.length > 0 && !priceChangeConfirmed && (
          <div
            role="alert"
            style={{
              marginBottom: 24,
              padding: "16px 20px",
              borderRadius: 12,
              background: "#fff4f5",
              border: "1.5px solid #d40027",
              color: "#17191C",
            }}
          >
            <div style={{ fontWeight: 800, fontSize: 15, color: "#ac081b", marginBottom: 6 }}>
              Cart Prices Updated
            </div>
            <ul style={{ margin: "0 0 12px 18px", padding: 0, fontSize: 14, lineHeight: 1.6 }}>
              {priceChanges.map((c) => (
                <li key={c.id}>
                  <strong>{c.name}</strong>: Product price updated from{" "}
                  <span style={{ textDecoration: "line-through", color: "#747474" }}>
                    {formatPrice(c.previousPrice)}
                  </span>{" "}
                  to <strong style={{ color: "#d40027" }}>{formatPrice(c.newPrice)}</strong>.
                </li>
              ))}
            </ul>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
              <span style={{ fontSize: 13.5, color: "#303638", fontWeight: 600 }}>
                Your cart total has been updated to {formatPrice(subtotal + (shippingCharge ?? 0))}. Please confirm before proceeding to checkout.
              </span>
              <button
                type="button"
                onClick={confirmPriceChanges}
                style={{
                  padding: "9px 18px",
                  borderRadius: 8,
                  border: "none",
                  background: "#d40027",
                  color: "#FFFFFF",
                  fontSize: 13.5,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Confirm Updated Total
              </button>
            </div>
          </div>
        )}

        {/* Stock Adjustment Notice */}
        {stockAdjustments.length > 0 && (
          <div
            style={{
              marginBottom: 20,
              padding: "12px 18px",
              borderRadius: 10,
              background: "#FEF3C7",
              border: "1px solid #F59E0B",
              color: "#92400E",
              fontSize: 13.5,
              fontWeight: 600,
            }}
          >
            {stockAdjustments.map((s) => (
              <div key={s.id}>
                Quantity for <strong>{s.name}</strong> was adjusted from {s.previousQty} to {s.newQty} based on available stock.
              </div>
            ))}
          </div>
        )}

        {/* Unavailable Items Warning */}
        {hasUnavailableItems && (
          <div
            role="alert"
            style={{
              marginBottom: 24,
              padding: "14px 18px",
              borderRadius: 10,
              background: "#FEF2F2",
              border: "1px solid #FCA5A5",
              color: "#DC2626",
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            One or more items in your cart are currently unavailable or out of stock. Please remove them to proceed to checkout.
          </div>
        )}

        {/* Max Order Quantity Limit Warning */}
        {qtyError && (
          <div
            role="alert"
            style={{
              marginBottom: 20,
              padding: "12px 18px",
              borderRadius: 10,
              background: "#FEF2F2",
              border: "1px solid #FCA5A5",
              color: "#DC2626",
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            {qtyError}
          </div>
        )}

        {isEmpty ? (
          <div style={{ textAlign: "center", padding: "80px 0" }}>
            <p style={{ color: "#777777", fontSize: 18, marginBottom: 32 }}>
              Your cart is empty.
            </p>
            <Link href="/products" className="btn bp">
              Continue Shopping <ArrowIcon />
            </Link>
          </div>
        ) : (
          <div className="cart-layout" style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: 64, alignItems: "start" }}>
            {/* ── Line items ── */}
            <div>
              {items.map((item) => {
                const isUnavailable = item.inStock === false || Boolean(item.unavailableReason)
                const isPriceUpdated = changedIds.has(item.id)
                const atMaxStock = item.stock != null && item.stock > 0 && item.quantity >= item.stock
                const hasRegularStrike =
                  item.regularPrice != null && item.regularPrice > item.price
                const packKey = item.selectedPack
                  ? `${item.selectedPack.id}_${item.selectedPack.quantity}`
                  : ""
                const productHandle = (item.id || item.productId || "").trim()
                const productHref = productHandle
                  ? `/products/${encodeURIComponent(productHandle)}`
                  : ""

                return (
                  <div
                    key={`${item.productId || item.id}::${item.selectedColor?.name || ""}::${packKey}`}
                    className="cart-item"
                    style={{
                      border: isUnavailable
                        ? "1.5px solid #FCA5A5"
                        : isPriceUpdated
                        ? "1.5px solid #d40027"
                        : undefined,
                      background: isUnavailable
                        ? "#FEF2F2"
                        : isPriceUpdated
                        ? "#FFF9F5"
                        : undefined,
                      borderRadius: isUnavailable || isPriceUpdated ? 10 : undefined,
                      padding: isUnavailable || isPriceUpdated ? "16px" : undefined,
                    }}
                  >
                    {/* Thumbnail */}
                    <Link
                      href={`/products/${encodeURIComponent(item.id)}${item.selectedPack?.id ? `?pack=${encodeURIComponent(item.selectedPack.id)}` : ""}`}
                      style={{ display: "block", borderRadius: 8, overflow: "hidden", background: "#F5F5F5", border: "1px solid #E5E5E5", aspectRatio: "1", position: "relative" }}
                    >
                      {(() => {
                        const firstUrl = item.imageUrl ? item.imageUrl.split(",")[0].trim() : ""
                        if (!firstUrl || firstUrl === "-") return false
                        if (firstUrl.startsWith("/")) return firstUrl
                        try { new URL(firstUrl); return firstUrl } catch { return false }
                      })() ? (
                        <img src={item.imageUrl.split(",")[0].trim()} alt={item.name} style={{ width: "100%", height: "100%", display: "block", objectFit: "contain", padding: "8px" }} />
                      ) : (
                        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: "#747474", fontFamily: "monospace", padding: 8, textAlign: "center" }}>
                          {item.name}
                        </div>
                      )}
                    </Link>

                    {/* Details */}
                    <div>
                      <Link
                        href={`/products/${encodeURIComponent(item.id)}${item.selectedPack?.id ? `?pack=${encodeURIComponent(item.selectedPack.id)}` : ""}`}
                        style={{ display: "inline-block", fontFamily: "var(--font-sora)", fontWeight: 700, fontSize: 16, marginBottom: 6, color: "#17191C", textDecoration: "none" }}
                      >
                        {item.name}
                      </Link>
                      {item.selectedPack && (
                        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 6, marginRight: 8, fontSize: 12, fontWeight: 700, color: "#ac081b", background: "#FFF5EE", border: "1px solid #f5c2c7", padding: "2px 8px", borderRadius: 6 }}>
                          <span>{item.selectedPack.label}</span>
                        </div>
                      )}
                      {item.selectedColor && (
                        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 6, fontSize: 12.5, fontWeight: 600, color: "#374151" }}>
                          <span
                            style={{
                              width: 12,
                              height: 12,
                              borderRadius: "50%",
                              backgroundColor: item.selectedColor.hex,
                              border: "1px solid #D1D5DB",
                              display: "inline-block",
                              flexShrink: 0,
                            }}
                          />
                          <span>Colour: {item.selectedColor.name}</span>
                        </div>
                      )}
                      <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 14.5, color: "#d40027", fontWeight: 800 }}>
                          {formatPrice(item.price)}
                        </span>
                        {hasRegularStrike && (
                          <span style={{ fontSize: 12.5, color: "#9CA3AF", textDecoration: "line-through" }}>
                            {formatPrice(item.regularPrice!)}
                          </span>
                        )}
                        {isPriceUpdated && (
                          <span style={{ fontSize: 11, fontWeight: 700, color: "#ac081b", background: "#FFE4D1", padding: "2px 6px", borderRadius: 4 }}>
                            Price Updated
                          </span>
                        )}
                      </div>
                      {isUnavailable && (
                        <div style={{ marginTop: 6, fontSize: 12.5, fontWeight: 700, color: "#DC2626" }}>
                          {item.unavailableReason === "deleted"
                            ? "This product is no longer available."
                            : item.unavailableReason === "inactive"
                            ? "This product is currently unavailable."
                            : item.unavailableReason === "pack_unavailable"
                            ? "Selected pack option is unavailable. Please remove it and select another pack."
                            : item.unavailableReason === "color_unavailable"
                            ? "Selected colour is unavailable. Please remove it and select another colour."
                            : "Out of stock."}
                        </div>
                      )}
                    </div>

                    {/* Qty controls */}
                    <div style={{ display: "flex", alignItems: "center", gap: 8, border: "1px solid #E5E5E5", borderRadius: 6, background: "#FFFFFF", padding: "4px 8px", opacity: isUnavailable ? 0.5 : 1 }}>
                      <button
                        type="button"
                        onClick={() => {
                          setQtyError("")
                          if (item.quantity <= 1) {
                            setPendingRemoval({ item, packKey })
                          } else {
                            updateQuantity(item.id, item.quantity - 1, item.selectedColor?.name ?? null, packKey)
                          }
                        }}
                        disabled={loading || isUnavailable}
                        style={{ color: "#17191C", display: "flex", padding: 4, cursor: isUnavailable ? "not-allowed" : "pointer", background: "none", border: "none" }}
                      >
                        <MinusIcon />
                      </button>
                      <CartQtyInput
                        quantity={item.quantity}
                        disabled={loading || isUnavailable}
                        onCommitQty={(nextQty) => {
                          if (nextQty < 1) {
                            setPendingRemoval({ item, packKey })
                            return false
                          }
                          const res = updateQuantity(
                            item.id,
                            nextQty,
                            item.selectedColor?.name ?? null,
                            packKey
                          )
                          if (!res.ok) {
                            setQtyError(res.error || "Unable to update quantity.")
                            return false
                          }
                          setQtyError("")
                          return true
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const res = updateQuantity(item.id, item.quantity + 1, item.selectedColor?.name ?? null, packKey)
                          if (!res.ok) {
                            setQtyError(res.error || "Unable to update quantity.")
                          } else {
                            setQtyError("")
                          }
                        }}
                        disabled={loading || isUnavailable || atMaxStock}
                        title={atMaxStock ? `Max available stock: ${item.stock}` : "Increase quantity"}
                        style={{ color: "#17191C", display: "flex", padding: 4, cursor: isUnavailable || atMaxStock ? "not-allowed" : "pointer", opacity: atMaxStock ? 0.35 : 1, background: "none", border: "none" }}
                      >
                        <PlusIcon />
                      </button>
                    </div>

                    {/* Subtotal + Remove */}
                    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                      <div style={{ fontFamily: "var(--font-sora)", fontWeight: 800, fontSize: 18 }}>
                        {formatPrice(item.price * item.quantity)}
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingRemoval({ item, packKey })}
                        disabled={loading}
                        aria-label={`Remove ${item.name}`}
                        style={{ color: "var(--text2)", display: "flex", opacity: 0.7, transition: "opacity 0.2s", background: "none", border: "none", cursor: "pointer" }}
                      >
                        <TrashIcon />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* ── Summary ── */}
            <div className="cart-summary" style={{ background: "var(--cBg)", border: "1px solid var(--bd)", borderRadius: "var(--rL)", padding: 32, position: "sticky", top: 100 }}>
              <div style={{ fontFamily: "var(--font-sora)", fontSize: 14, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 16, color: "var(--text2)" }}>
                Order Summary
              </div>

              <FreeShippingBanner variant="checkout" eligibleAmount={totalWithGst} />

              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, fontSize: 14 }}>
                <span style={{ color: "var(--text2)" }}>Product Subtotal (Excl. GST)</span>
                <span style={{ fontWeight: 600 }}>{formatPrice(taxableSubtotal)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, fontSize: 14 }}>
                <span style={{ color: "var(--text2)" }}>GST</span>
                <span style={{ fontWeight: 600 }}>{formatPrice(gstAmount)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14, fontSize: 15 }}>
                <span style={{ color: "var(--text)", fontWeight: 700 }}>Total (Incl. GST)</span>
                <span style={{ fontWeight: 800 }}>{formatPrice(totalWithGst)}</span>
              </div>

              {/* Saved Delivery Address Selection */}
              {status === "authenticated" && (addressesLoading || savedDeliveryAddresses.length > 0) && (
                <div style={{ marginBottom: 14, padding: "12px 14px", background: "var(--bg)", borderRadius: 10, border: "1px solid var(--bd)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text2)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                      Select Delivery Address
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAddressId("manual")
                        setTimeout(() => pincodeInputRef.current?.focus(), 20)
                      }}
                      style={{
                        background: "none",
                        border: "none",
                        padding: 0,
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: selectedAddressId === "manual" ? "#d40027" : "var(--text2)",
                        cursor: "pointer",
                        textDecoration: "underline",
                      }}
                    >
                      Enter Another PIN Code
                    </button>
                  </div>

                  {addressesLoading ? (
                    <div style={{ fontSize: 12, color: "var(--text2)" }}>Loading saved addresses…</div>
                  ) : (
                    <div style={{ display: "grid", gap: 8 }}>
                      {savedDeliveryAddresses.map((addr) => {
                        const isSelected = selectedAddressId === addr.id
                        return (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => {
                              setSelectedAddressId(addr.id)
                              setDeliveryPincode(addr.pincode)
                              try {
                                sessionStorage.setItem("claspo_selected_delivery_address_id", addr.id)
                                sessionStorage.setItem("claspo_delivery_pincode", addr.pincode)
                                localStorage.setItem("claspo_delivery_pincode", addr.pincode)
                              } catch {}
                            }}
                            style={{
                              width: "100%",
                              textAlign: "left",
                              padding: "10px 12px",
                              borderRadius: 8,
                              border: isSelected ? "1.5px solid #d40027" : "1px solid var(--bd)",
                              background: isSelected ? "#FFF5F6" : "var(--cBg)",
                              cursor: "pointer",
                              display: "flex",
                              flexDirection: "column",
                              gap: 3,
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                              <span style={{ fontSize: 11.5, fontWeight: 800, color: isSelected ? "#d40027" : "#111827" }}>
                                {addr.label} • {addr.fullName}
                              </span>
                              <span style={{ fontSize: 11, fontWeight: 700, color: isSelected ? "#d40027" : "#6B7280" }}>
                                {isSelected ? "Selected" : `PIN ${addr.pincode}`}
                              </span>
                            </div>
                            <div style={{ fontSize: 12, color: "#4B5563", lineHeight: 1.4 }}>
                              {addr.addressLine1}
                              {addr.addressLine2 ? `, ${addr.addressLine2}` : ""}, {addr.city}, {addr.state} — <strong>{addr.pincode}</strong>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Delivery PIN Code Input */}
              <div style={{ marginBottom: 16, padding: "12px 14px", background: "var(--bg)", borderRadius: 10, border: "1px solid var(--bd)" }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "var(--text2)", marginBottom: 6 }}>
                  Delivery PIN Code
                </label>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    ref={pincodeInputRef}
                    type="text"
                    maxLength={6}
                    placeholder="Enter 6-digit PIN"
                    value={deliveryPincode}
                    onChange={(e) => {
                      const nextPin = e.target.value.replace(/\D/g, "").slice(0, 6)
                      setDeliveryPincode(nextPin)
                      const matched = savedDeliveryAddresses.find((a) => a.pincode === nextPin)
                      setSelectedAddressId(matched ? matched.id : "manual")
                    }}
                    style={{
                      flex: 1,
                      padding: "8px 12px",
                      borderRadius: 6,
                      border: "1px solid var(--bd)",
                      fontSize: 13,
                      fontWeight: 600,
                      background: "var(--cBg)",
                      color: "var(--text)",
                      outline: "none",
                    }}
                  />
                </div>
                {shippingDetails?.city && shippingDetails?.state && /^[1-9][0-9]{5}$/.test(deliveryPincode) && !shippingError && (
                  <span style={{ fontSize: 11.5, color: "#15803D", fontWeight: 600, marginTop: 4, display: "block" }}>
                    Delivering to {shippingDetails.city}, {shippingDetails.state} ({deliveryPincode})
                  </span>
                )}
                {deliveryPincode.length > 0 && deliveryPincode.length < 6 && (
                  <span style={{ fontSize: 11, color: "var(--text2)", marginTop: 4, display: "block" }}>
                    Enter complete 6-digit PIN code
                  </span>
                )}
              </div>

              {/* Shipping Row */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 20, fontSize: 13 }}>
                <span style={{ color: "var(--text2)", flexShrink: 0 }}>
                  Shipping {shippingCharge !== null ? "" : ""}
                </span>
                <span style={{ textAlign: "right" }}>
                  {shippingLoading ? (
                    <span style={{ color: "var(--text2)", fontStyle: "italic" }}>Calculating shipping…</span>
                  ) : shippingCharge !== null ? (
                    <div>
                      {shippingCharge === 0 ? (
                        <span style={{ fontWeight: 700, color: "#16a34a" }}>Free Shipping</span>
                      ) : (
                        <span style={{ fontWeight: 700, color: "var(--text)" }}>{formatPrice(shippingCharge)}</span>
                      )}
                      {shippingDetails?.chargeableWeightGrams && (
                        <div style={{ fontSize: 10.5, color: "var(--text2)", marginTop: 2 }}>
                          Chargeable: {(shippingDetails.chargeableWeightGrams / 1000).toFixed(2)} kg
                        </div>
                      )}
                    </div>
                  ) : shippingError ? (
                    <span style={{ color: "#DC2626", fontWeight: 600, fontSize: 12 }}>
                      {shippingError}
                    </span>
                  ) : (
                    <span style={{ color: "var(--text2)", fontStyle: "italic", fontSize: 12 }}>
                      Enter delivery PIN code to calculate shipping.
                    </span>
                  )}
                </span>
              </div>

              <div style={{ borderTop: "1px solid var(--bd)", paddingTop: 20, marginBottom: 24, display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <div>
                  <span style={{ fontFamily: "var(--font-sora)", fontWeight: 700 }}>Total</span>
                  {shippingCharge === null && (
                    <div style={{ fontSize: 10.5, color: "var(--text2)", marginTop: 2 }}>
                      *Excluding shipping charges
                    </div>
                  )}
                </div>
                <span style={{ fontFamily: "var(--font-sora)", fontWeight: 800, fontSize: 22, color: "var(--acc)" }}>
                  {formatPrice(totalWithGst > 0 ? totalWithGst + (shippingCharge ?? 0) : 0)}
                </span>
              </div>

              {checkoutBlocked ? (
                <button
                  type="button"
                  disabled
                  className="btn bp"
                  style={{ width: "100%", justifyContent: "center", opacity: 0.5, cursor: "not-allowed" }}
                >
                  {!priceChangeConfirmed
                    ? "Confirm Updated Total First"
                    : hasUnavailableItems
                    ? "Remove Unavailable Items"
                    : "Proceed to Checkout"}
                </button>
              ) : (
                <Link href="/checkout" className="btn bp" style={{ width: "100%", justifyContent: "center" }}>
                  Proceed to Checkout <ArrowIcon />
                </Link>
              )}

              <Link href="/products" style={{ display: "block", textAlign: "center", marginTop: 16, fontSize: 13, color: "var(--text2)" }}>
                Continue Shopping
              </Link>
            </div>
          </div>
        )}

        {pendingRemoval && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-cart-item-title"
            onClick={() => setPendingRemoval(null)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 9999,
              background: "rgba(17, 24, 39, 0.55)",
              backdropFilter: "blur(4px)",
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
                background: "#FFFFFF",
                borderRadius: 16,
                padding: 24,
                boxShadow: "0 20px 50px rgba(0, 0, 0, 0.2)",
                border: "1px solid #E5E7EB",
              }}
            >
              <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 16 }}>
                {pendingRemoval.item.imageUrl && (
                  <img
                    src={pendingRemoval.item.imageUrl}
                    alt={pendingRemoval.item.name}
                    style={{ width: 56, height: 56, borderRadius: 10, objectFit: "cover", border: "1px solid #E5E7EB", flexShrink: 0 }}
                  />
                )}
                <div>
                  <h3 id="remove-cart-item-title" style={{ margin: 0, fontSize: 17, fontWeight: 800, color: "#111827" }}>
                    Remove from Cart?
                  </h3>
                  <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "#6B7280", lineHeight: 1.4 }}>
                    {pendingRemoval.item.name}
                  </p>
                </div>
              </div>

              <p style={{ margin: "0 0 20px", fontSize: 14, color: "#4B5563", lineHeight: 1.5 }}>
                Would you like to save this item to your wishlist for later or remove it from your cart?
              </p>

              <div style={{ display: "grid", gap: 10 }}>
                <button
                  type="button"
                  disabled={movingToWishlist}
                  onClick={async () => {
                    const { item, packKey } = pendingRemoval
                    const targetId = item.productId || item.id
                    setMovingToWishlist(true)
                    setWishlistNotice(null)
                    try {
                      const alreadySaved = isInWishlist([targetId, item.id])
                      const ok = alreadySaved ? true : await addToWishlist(targetId, [item.id])
                      if (!ok) {
                        setWishlistNotice({
                          type: "error",
                          text: "Could not move item to wishlist. It remains in your cart.",
                        })
                        return
                      }
                      removeItem(targetId, item.selectedColor?.name ?? null, packKey)
                      setPendingRemoval(null)
                      setWishlistNotice({
                        type: "success",
                        text: alreadySaved
                          ? `${item.name} is already in your wishlist and was removed from your cart.`
                          : `${item.name} moved to your wishlist.`,
                      })
                    } finally {
                      setMovingToWishlist(false)
                    }
                  }}
                  style={{
                    width: "100%",
                    padding: "12px 16px",
                    borderRadius: 10,
                    border: "none",
                    background: "#d40027",
                    color: "#FFFFFF",
                    fontSize: 14.5,
                    fontWeight: 800,
                    cursor: movingToWishlist ? "not-allowed" : "pointer",
                    opacity: movingToWishlist ? 0.7 : 1,
                  }}
                >
                  {movingToWishlist ? "Moving to Wishlist…" : "Move to Wishlist"}
                </button>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => {
                      const { item, packKey } = pendingRemoval
                      removeItem(item.productId || item.id, item.selectedColor?.name ?? null, packKey)
                      setPendingRemoval(null)
                    }}
                    style={{
                      padding: "11px 14px",
                      borderRadius: 10,
                      border: "1px solid #FECACA",
                      background: "#FEF2F2",
                      color: "#DC2626",
                      fontSize: 14,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Remove
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingRemoval(null)}
                    style={{
                      padding: "11px 14px",
                      borderRadius: 10,
                      border: "1px solid #D1D5DB",
                      background: "#FFFFFF",
                      color: "#374151",
                      fontSize: 14,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
