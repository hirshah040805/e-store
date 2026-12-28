"use client"

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react"
import { useSession } from "next-auth/react"
import {
  MAX_ORDER_QTY_MESSAGE,
  MAX_ORDER_QTY_PER_PRODUCT,
  getTotalProductQuantity,
  matchesSameProduct,
} from "@/lib/order-limits"

// ── Types ─────────────────────────────────────────────────────────────────────
export interface CartSelectedColor {
  id?: string
  name: string
  hex: string
}

export interface CartSelectedPack {
  id: string
  quantity: number
  label: string
  price: number
  discountPrice?: number | null
}

export interface CartItem {
  id: string         // product handle or id
  productId?: string // immutable Google Sheets productId (prod_...)
  name: string
  price: number      // effective selling price in INR
  regularPrice?: number
  discountPrice?: number | null
  gstRate?: number
  quantity: number
  imageUrl: string
  category: string
  stock?: number
  inStock?: boolean
  selectedColor?: CartSelectedColor | null
  selectedPack?: CartSelectedPack | null
  unavailableReason?: "deleted" | "inactive" | "out_of_stock" | "color_unavailable" | "pack_unavailable" | null
}

export interface CartPriceChange {
  id: string
  productId: string
  name: string
  previousPrice: number
  newPrice: number
}

export interface CartStockAdjustment {
  id: string
  name: string
  previousQty: number
  newQty: number
}

export interface CartActionResult {
  ok: boolean
  error?: string
}

interface CartContextValue {
  items: CartItem[]
  loading: boolean
  syncing: boolean
  totalItems: number
  subtotal: number
  priceChanges: CartPriceChange[]
  stockAdjustments: CartStockAdjustment[]
  hasUnavailableItems: boolean
  priceChangeConfirmed: boolean
  confirmPriceChanges: () => void
  syncCart: () => Promise<void>
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number) => CartActionResult
  removeItem: (id: string, colorName?: string | null, packKey?: string | null) => void
  updateQuantity: (id: string, quantity: number, colorName?: string | null, packKey?: string | null) => CartActionResult
  clearCart: () => void
}

// ── Context ───────────────────────────────────────────────────────────────────
const CartContext = createContext<CartContextValue | null>(null)

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error("useCart must be used inside CartProvider")
  return ctx
}

function normalizeColorKey(colorName?: string | null): string {
  return (colorName || "").trim().toLowerCase()
}

function normalizePackKey(pack?: Pick<CartSelectedPack, "id" | "quantity" | "label"> | string | null): string {
  if (!pack) return ""
  if (typeof pack === "string") return pack.trim().toLowerCase()
  return `${pack.id || ""}_${pack.quantity || ""}`.toLowerCase()
}

function sameCartItem(
  a: Pick<CartItem, "id" | "productId" | "selectedColor" | "selectedPack">,
  b: Pick<CartItem, "id" | "productId" | "selectedColor" | "selectedPack">
): boolean {
  const productMatches =
    a.productId && b.productId ? a.productId === b.productId : a.id === b.id
  if (!productMatches) return false
  if (normalizeColorKey(a.selectedColor?.name) !== normalizeColorKey(b.selectedColor?.name)) {
    return false
  }
  return normalizePackKey(a.selectedPack) === normalizePackKey(b.selectedPack)
}

// ── Provider ──────────────────────────────────────────────────────────────────
export function CartProvider({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession()
  const [items, setItems] = useState<CartItem[]>([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [priceChanges, setPriceChanges] = useState<CartPriceChange[]>([])
  const [stockAdjustments, setStockAdjustments] = useState<CartStockAdjustment[]>([])
  const [priceChangeConfirmed, setPriceChangeConfirmed] = useState(true)
  const isInitialLoad = useRef(true)
  const itemsRef = useRef<CartItem[]>([])
  const cartVersionRef = useRef(0)
  itemsRef.current = items

  const userId = (session?.user as any)?.id || session?.user?.email || null
  const userCartKey = userId ? `claspo_cart_${userId}` : null

  const persistCartNow = useCallback(
    (nextItems: CartItem[]) => {
      if (status !== "authenticated" || !userCartKey) return
      try {
        localStorage.setItem(userCartKey, JSON.stringify(nextItems))
      } catch {
        // ignore storage errors
      }
    },
    [status, userCartKey]
  )

  const syncWithServer = useCallback(async (sourceItems?: CartItem[]) => {
    const target = sourceItems ?? itemsRef.current
    if (!target || target.length === 0) {
      setPriceChanges([])
      setStockAdjustments([])
      setPriceChangeConfirmed(true)
      return
    }

    const startVersion = cartVersionRef.current
    setSyncing(true)
    try {
      const res = await fetch("/api/cart/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: target.map((i) => ({
            id: i.id,
            productId: i.productId,
            price: i.price,
            quantity: i.quantity,
            selectedColor: i.selectedColor ?? null,
            selectedPack: i.selectedPack ?? null,
          })),
        }),
      })
      if (!res.ok) return

      const data = await res.json()
      if (!Array.isArray(data.items)) return

      const detectedPriceChanges: CartPriceChange[] = []
      const detectedStockAdjustments: CartStockAdjustment[] = []

      const updated: CartItem[] = target.map((existing, idx) => {
        const existingColorKey = normalizeColorKey(existing.selectedColor?.name)
        const existingPackKey = normalizePackKey(existing.selectedPack)
        const match =
          data.items[idx] ??
          data.items.find(
            (s: any) =>
              ((existing.productId && s.productId === existing.productId) ||
                s.legacyId === existing.id ||
                s.id === existing.id) &&
              normalizeColorKey(s.selectedColor?.name) === existingColorKey &&
              normalizePackKey(s.selectedPack) === existingPackKey
          )
        if (!match) return existing

        if (match.priceChanged && match.found) {
          detectedPriceChanges.push({
            id: match.id,
            productId: match.productId,
            name: match.name || existing.name,
            previousPrice: match.previousPrice,
            newPrice: match.newPrice,
          })
        }

        if (match.stockAdjusted) {
          detectedStockAdjustments.push({
            id: match.id,
            name: match.name || existing.name,
            previousQty: existing.quantity,
            newQty: match.adjustedQuantity,
          })
        }

        if (!match.found) {
          return {
            ...existing,
            inStock: false,
            stock: 0,
            unavailableReason: "deleted",
          }
        }

        return {
          ...existing,
          id: match.id,
          productId: match.productId,
          name: match.name,
          category: match.category,
          imageUrl: match.imageUrl || existing.imageUrl,
          regularPrice: match.regularPrice,
          discountPrice: match.discountPrice,
          price: match.price,
          gstRate: match.gstRate ?? existing.gstRate,
          stock: match.stock,
          inStock: match.available,
          selectedColor: match.selectedColor !== undefined ? match.selectedColor : existing.selectedColor,
          selectedPack: match.selectedPack !== undefined ? match.selectedPack : existing.selectedPack,
          unavailableReason: match.unavailableReason ?? null,
          quantity: match.stockAdjusted ? match.adjustedQuantity : existing.quantity,
        }
      })

      setItems((currentItems) => {
        if (cartVersionRef.current !== startVersion) {
          if (currentItems.length === 0) return currentItems
          const merged = currentItems.map((curr) => {
            const synced = updated.find((u) => sameCartItem(u, curr))
            if (!synced) return curr
            return { ...synced, quantity: curr.quantity }
          })
          persistCartNow(merged)
          return merged
        }
        persistCartNow(updated)
        return updated
      })
      if (cartVersionRef.current === startVersion) {
        if (detectedPriceChanges.length > 0) {
          setPriceChanges(detectedPriceChanges)
          setPriceChangeConfirmed(false)
        }
        if (detectedStockAdjustments.length > 0) {
          setStockAdjustments(detectedStockAdjustments)
        }
      }
    } catch {
      // Keep existing items if offline
    } finally {
      setSyncing(false)
    }
  }, [])

  // Hydrate cart when authentication status changes
  useEffect(() => {
    if (status === "loading") {
      setLoading(true)
      return
    }

    if (status === "authenticated" && userCartKey) {
      try {
        let loadedItems: CartItem[] = []
        const saved = localStorage.getItem(userCartKey)
        if (saved) {
          loadedItems = JSON.parse(saved)
          if (!Array.isArray(loadedItems)) loadedItems = []
        }

        const legacyGuest = localStorage.getItem("cs_cart_v2") || localStorage.getItem("claspo_cart_guest")
        if (legacyGuest) {
          try {
            const guestItems: CartItem[] = JSON.parse(legacyGuest)
            if (Array.isArray(guestItems) && guestItems.length > 0) {
              const merged = [...loadedItems]
              for (const gItem of guestItems) {
                const currentProductQty = getTotalProductQuantity(merged, gItem)
                const remainingAllowed = Math.max(0, MAX_ORDER_QTY_PER_PRODUCT - currentProductQty)
                if (remainingAllowed <= 0) continue

                const idx = merged.findIndex((i) => sameCartItem(i, gItem))
                if (idx >= 0) {
                  const desiredAdd = Math.max(0, gItem.quantity - merged[idx].quantity)
                  const cappedQty = merged[idx].quantity + Math.min(desiredAdd, remainingAllowed)
                  merged[idx] = { ...merged[idx], quantity: Math.min(cappedQty, MAX_ORDER_QTY_PER_PRODUCT) }
                } else {
                  merged.push({ ...gItem, quantity: Math.min(gItem.quantity, remainingAllowed) })
                }
              }
              loadedItems = merged
              localStorage.setItem(userCartKey, JSON.stringify(merged))
            }
          } catch {
            // ignore corrupt legacy data
          } finally {
            localStorage.removeItem("cs_cart_v2")
            localStorage.removeItem("claspo_cart_guest")
          }
        }

        setItems(loadedItems)
        if (loadedItems.length > 0) {
          void syncWithServer(loadedItems)
        }
      } catch {
        setItems([])
      } finally {
        setLoading(false)
        isInitialLoad.current = false
      }
    } else {
      setItems([])
      setPriceChanges([])
      setStockAdjustments([])
      setPriceChangeConfirmed(true)
      setLoading(false)
      isInitialLoad.current = false
    }
  }, [status, userCartKey, syncWithServer])

  // Persist to user-scoped localStorage on every cart change (only when authenticated)
  useEffect(() => {
    if (isInitialLoad.current || status !== "authenticated" || !userCartKey) {
      return
    }
    try {
      localStorage.setItem(userCartKey, JSON.stringify(items))
    } catch {
      // ignore storage errors
    }
  }, [items, status, userCartKey])

  const addItem = useCallback((product: Omit<CartItem, "quantity">, quantity = 1): CartActionResult => {
    const currentProductQty = getTotalProductQuantity(itemsRef.current, product)
    if (quantity > MAX_ORDER_QTY_PER_PRODUCT || currentProductQty + quantity > MAX_ORDER_QTY_PER_PRODUCT) {
      return { ok: false, error: MAX_ORDER_QTY_MESSAGE }
    }

    cartVersionRef.current += 1
    setItems((prev) => {
      const prevProductQty = getTotalProductQuantity(prev, product)
      if (prevProductQty + quantity > MAX_ORDER_QTY_PER_PRODUCT) {
        return prev
      }
      const existing = prev.find((i) => sameCartItem(i, product))
      let next: CartItem[]
      if (existing) {
        const nextQty =
          product.stock != null && product.stock > 0
            ? Math.min(existing.quantity + quantity, product.stock)
            : existing.quantity + quantity
        next = prev.map((i) =>
          sameCartItem(i, product) ? { ...i, ...product, quantity: nextQty } : i
        )
      } else {
        const initialQty =
          product.stock != null && product.stock > 0
            ? Math.min(quantity, product.stock)
            : quantity
        next = [...prev, { ...product, quantity: initialQty }]
      }
      persistCartNow(next)
      return next
    })

    const variantLabel = [product.selectedColor?.name, product.selectedPack].filter(Boolean).join(" / ")
    fetch("/api/activity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activityType: "CART_ADD",
        action: "Added",
        description: `Added ${product.name} (Qty: ${quantity}) to cart`,
        productId: product.productId || product.id,
        productName: product.name,
        variant: variantLabel || undefined,
        quantity,
        idempotencyKey: `CART_ADD:${product.productId || product.id}:${variantLabel}:${quantity}:${Math.floor(Date.now() / 1000)}`,
      }),
    }).catch(() => {})

    return { ok: true }
  }, [])

  const removeItem = useCallback((id: string, colorName?: string | null, packKey?: string | null) => {
    const targetColorKey = normalizeColorKey(colorName)
    const matchesRemoval = (i: CartItem) => {
      const matchesId = i.id === id || i.productId === id
      if (!matchesId) return false
      if (colorName !== undefined && normalizeColorKey(i.selectedColor?.name) !== targetColorKey) {
        return false
      }
      if (packKey !== undefined && normalizePackKey(i.selectedPack) !== normalizePackKey(packKey)) {
        return false
      }
      return true
    }

    const removedItem = itemsRef.current.find(matchesRemoval)
    if (!removedItem) return

    cartVersionRef.current += 1
    setItems((prev) => {
      const next = prev.filter((i) => !matchesRemoval(i))
      persistCartNow(next)
      return next
    })
    setPriceChanges((prev) => prev.filter((c) => c.id !== id && c.productId !== id))

    const variantLabel = [removedItem.selectedColor?.name, removedItem.selectedPack].filter(Boolean).join(" / ")
    fetch("/api/activity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activityType: "CART_REMOVE",
        action: "Removed",
        description: `Removed ${removedItem.name} (Qty: ${removedItem.quantity}) from cart`,
        productId: removedItem.productId || removedItem.id,
        productName: removedItem.name,
        variant: variantLabel || undefined,
        quantity: removedItem.quantity,
        idempotencyKey: `CART_REMOVE:${id}:${variantLabel}:${Math.floor(Date.now() / 1000)}`,
      }),
    }).catch(() => {})
  }, [])

  const updateQuantity = useCallback((id: string, quantity: number, colorName?: string | null, packKey?: string | null): CartActionResult => {
    const targetColorKey = normalizeColorKey(colorName)
    const matchesTarget = (i: CartItem) => {
      const matchesId = i.id === id || i.productId === id
      if (!matchesId) return false
      if (colorName !== undefined && normalizeColorKey(i.selectedColor?.name) !== targetColorKey) {
        return false
      }
      if (packKey !== undefined && normalizePackKey(i.selectedPack) !== normalizePackKey(packKey)) {
        return false
      }
      return true
    }

    const existing = itemsRef.current.find(matchesTarget)

    if (quantity < 1) {
      cartVersionRef.current += 1
      setItems((prev) => {
        const next = prev.filter((i) => !matchesTarget(i))
        persistCartNow(next)
        return next
      })
      if (existing) {
        const variantLabel = [existing.selectedColor?.name, existing.selectedPack].filter(Boolean).join(" / ")
        fetch("/api/activity", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            activityType: "CART_REMOVE",
            action: "Removed",
            description: `Removed ${existing.name} (Qty: ${existing.quantity}) from cart`,
            productId: existing.productId || existing.id,
            productName: existing.name,
            variant: variantLabel || undefined,
            quantity: existing.quantity,
            idempotencyKey: `CART_REMOVE:${id}:${variantLabel}:${Math.floor(Date.now() / 1000)}`,
          }),
        }).catch(() => {})
      }
      return { ok: true }
    } else {
      const otherVariantsQty = itemsRef.current.reduce(
        (sum, i) =>
          !matchesTarget(i) && matchesSameProduct(i, existing || { id })
            ? sum + i.quantity
            : sum,
        0
      )
      if (
        quantity > (existing?.quantity ?? 0) &&
        otherVariantsQty + quantity > MAX_ORDER_QTY_PER_PRODUCT
      ) {
        return { ok: false, error: MAX_ORDER_QTY_MESSAGE }
      }

      const cappedNext =
        existing?.stock != null && existing.stock > 0 ? Math.min(quantity, existing.stock) : quantity
      cartVersionRef.current += 1
      setItems((prev) => {
        const prevOtherQty = prev.reduce(
          (sum, i) =>
            !matchesTarget(i) && matchesSameProduct(i, existing || { id })
              ? sum + i.quantity
              : sum,
          0
        )
        const next = prev.map((i) => {
          if (!matchesTarget(i)) return i
          const stockCapped = i.stock != null && i.stock > 0 ? Math.min(quantity, i.stock) : quantity
          const maxAllowed = Math.max(0, MAX_ORDER_QTY_PER_PRODUCT - prevOtherQty)
          const capped = Math.min(stockCapped, maxAllowed)
          if (capped < 1 && i.quantity >= 1) return i
          return { ...i, quantity: capped }
        })
        persistCartNow(next)
        return next
      })
      if (existing && cappedNext !== existing.quantity) {
        const diff = cappedNext - existing.quantity
        const activityType = diff > 0 ? "CART_ADD" : "CART_REMOVE"
        const absDiff = Math.abs(diff)
        const variantLabel = [existing.selectedColor?.name, existing.selectedPack].filter(Boolean).join(" / ")
        fetch("/api/activity", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            activityType,
            action: "Updated",
            description: `${diff > 0 ? "Added" : "Removed"} ${existing.name} (Qty: ${absDiff}) ${diff > 0 ? "to" : "from"} cart`,
            productId: existing.productId || existing.id,
            productName: existing.name,
            variant: variantLabel || undefined,
            quantity: absDiff,
            idempotencyKey: `${activityType}:${id}:${variantLabel}:${cappedNext}:${Math.floor(Date.now() / 1000)}`,
          }),
        }).catch(() => {})
      }
      return { ok: true }
    }
  }, [])

  const clearCart = useCallback(() => {
    const prevItems = itemsRef.current
    if (prevItems.length > 0) {
      const totalQty = prevItems.reduce((s, i) => s + (i.quantity || 1), 0)
      const names = prevItems.map((i) => i.name).slice(0, 3).join(", ")
      fetch("/api/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activityType: "CART_REMOVE",
          action: "Cleared",
          description: `Cleared cart (${prevItems.length} item${prevItems.length === 1 ? "" : "s"}: ${names})`,
          productId: prevItems[0]?.productId || prevItems[0]?.id,
          productName: prevItems.length === 1 ? prevItems[0]?.name : `${prevItems.length} items (${names})`,
          quantity: totalQty,
          idempotencyKey: `CART_CLEAR:${totalQty}:${Math.floor(Date.now() / 1000)}`,
        }),
      }).catch(() => {})
    }
    cartVersionRef.current += 1
    setItems([])
    setPriceChanges([])
    setStockAdjustments([])
    setPriceChangeConfirmed(true)
    if (userCartKey) {
      try {
        localStorage.removeItem(userCartKey)
      } catch {
        // ignore
      }
    }
  }, [userCartKey])

  const confirmPriceChanges = useCallback(() => {
    setPriceChangeConfirmed(true)
    setPriceChanges([])
    setStockAdjustments([])
  }, [])

  const syncCart = useCallback(async () => {
    await syncWithServer()
  }, [syncWithServer])

  const hasUnavailableItems = items.some(
    (i) => i.inStock === false || Boolean(i.unavailableReason)
  )
  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0)
  const subtotal = items
    .filter((i) => i.inStock !== false && !i.unavailableReason)
    .reduce((sum, i) => sum + i.price * i.quantity, 0)

  return (
    <CartContext.Provider
      value={{
        items,
        loading,
        syncing,
        totalItems,
        subtotal,
        priceChanges,
        stockAdjustments,
        hasUnavailableItems,
        priceChangeConfirmed,
        confirmPriceChanges,
        syncCart,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}
