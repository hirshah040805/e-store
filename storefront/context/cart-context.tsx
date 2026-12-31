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
  getTotalProductQuantity,
  matchesSameProduct,
} from "@/lib/order-limits"
import { calculateOrderLineGst } from "@/lib/pricing"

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
  taxableSubtotal: number
  gstAmount: number
  totalWithGst: number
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
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const pendingSyncRef = useRef(false)
  const pendingActivitiesRef = useRef<
    Map<
      string,
      {
        productId: string
        productName: string
        variant: string
        delta: number
        action: string
      }
    >
  >(new Map())
  itemsRef.current = items

  const formatVariantLabel = (
    color?: CartSelectedColor | null,
    pack?: CartSelectedPack | null
  ): string => [color?.name?.trim(), pack?.label?.trim()].filter(Boolean).join(" / ")

  const queueCartActivity = useCallback(
    (entry: {
      productId: string
      productName: string
      variant: string
      delta: number
      action: string
    }) => {
      if (!entry.delta) return
      const key = `${entry.productId}::${entry.variant}`
      const prev = pendingActivitiesRef.current.get(key)
      if (prev) {
        const nextDelta = prev.delta + entry.delta
        if (nextDelta === 0) {
          pendingActivitiesRef.current.delete(key)
        } else {
          pendingActivitiesRef.current.set(key, {
            ...entry,
            delta: nextDelta,
            action: entry.action,
          })
        }
      } else {
        pendingActivitiesRef.current.set(key, entry)
      }
    },
    []
  )

  const flushPendingActivities = useCallback((keepalive = false) => {
    if (pendingActivitiesRef.current.size === 0) return
    const entries = Array.from(pendingActivitiesRef.current.values())
    pendingActivitiesRef.current.clear()
    const tsBucket = Math.floor(Date.now() / 1000)

    for (const item of entries) {
      if (item.delta === 0) continue
      const isAdd = item.delta > 0
      const absQty = Math.abs(item.delta)
      const activityType = isAdd ? "CART_ADD" : "CART_REMOVE"
      const verb = isAdd ? "Added" : "Removed"
      const prep = isAdd ? "to" : "from"
      try {
        void fetch("/api/activity", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          keepalive,
          body: JSON.stringify({
            activityType,
            action: item.action,
            description: `${verb} ${item.productName} (Qty: ${absQty}) ${prep} cart`,
            productId: item.productId,
            productName: item.productName,
            variant: item.variant || undefined,
            quantity: absQty,
            idempotencyKey: `${activityType}:${item.productId}:${item.variant}:${absQty}:${tsBucket}`,
          }),
        }).catch(() => {})
      } catch {}
    }
  }, [])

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

  const syncWithServer = useCallback(async (sourceItems?: CartItem[], forcePersistEmpty = false) => {
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current)
      syncTimerRef.current = null
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current)
      retryTimerRef.current = null
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }

    const target = sourceItems ?? itemsRef.current
    if ((!target || target.length === 0) && !forcePersistEmpty) {
      pendingSyncRef.current = false
      setPriceChanges([])
      setStockAdjustments([])
      setPriceChangeConfirmed(true)
      return
    }

    const startVersion = cartVersionRef.current
    const controller = new AbortController()
    abortControllerRef.current = controller
    pendingSyncRef.current = false
    flushPendingActivities(false)
    setSyncing(true)
    try {
      const res = await fetch("/api/cart/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          items: (target || []).map((i) => ({
            id: i.id,
            productId: i.productId,
            price: i.price,
            quantity: i.quantity,
            selectedColor: i.selectedColor ?? null,
            selectedPack: i.selectedPack ?? null,
          })),
        }),
      })
      if (!res.ok) {
        if (cartVersionRef.current === startVersion && status === "authenticated") {
          pendingSyncRef.current = true
          retryTimerRef.current = setTimeout(() => {
            if (cartVersionRef.current === startVersion) void syncWithServer(undefined, true)
          }, 2000)
        }
        return
      }

      const data = await res.json()
      if (!Array.isArray(data.items) || cartVersionRef.current !== startVersion) return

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
    } catch (err: any) {
      if (err?.name !== "AbortError" && cartVersionRef.current === startVersion && status === "authenticated") {
        pendingSyncRef.current = true
        retryTimerRef.current = setTimeout(() => {
          if (cartVersionRef.current === startVersion) void syncWithServer(undefined, true)
        }, 2000)
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
      }
      setSyncing(false)
    }
  }, [status, flushPendingActivities])

  const scheduleSync = useCallback(() => {
    if (status !== "authenticated") return
    pendingSyncRef.current = true
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current)
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current)
    syncTimerRef.current = setTimeout(() => {
      syncTimerRef.current = null
      void syncWithServer(itemsRef.current, true)
    }, 500)
  }, [status, syncWithServer])

  useEffect(() => {
    const flushPendingOnUnload = () => {
      if (status !== "authenticated") return
      flushPendingActivities(true)
      if (!pendingSyncRef.current) return
      pendingSyncRef.current = false
      const payload = JSON.stringify({
        items: itemsRef.current.map((i) => ({
          id: i.id,
          productId: i.productId,
          price: i.price,
          quantity: i.quantity,
          selectedColor: i.selectedColor ?? null,
          selectedPack: i.selectedPack ?? null,
        })),
      })
      try {
        void fetch("/api/cart/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
        })
      } catch {}
    }
    window.addEventListener("pagehide", flushPendingOnUnload)
    window.addEventListener("beforeunload", flushPendingOnUnload)
    return () => {
      window.removeEventListener("pagehide", flushPendingOnUnload)
      window.removeEventListener("beforeunload", flushPendingOnUnload)
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current)
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current)
    }
  }, [status])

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
                const idx = merged.findIndex((i) => sameCartItem(i, gItem))
                if (idx >= 0) {
                  const combined = merged[idx].quantity + Math.max(0, gItem.quantity)
                  const stockCapped =
                    merged[idx].stock != null && merged[idx].stock > 0
                      ? Math.min(combined, merged[idx].stock)
                      : combined
                  merged[idx] = { ...merged[idx], quantity: stockCapped }
                } else {
                  const initialQty =
                    gItem.stock != null && gItem.stock > 0
                      ? Math.min(Math.max(1, gItem.quantity), gItem.stock)
                      : Math.max(1, gItem.quantity)
                  merged.push({ ...gItem, quantity: initialQty })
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
        } else {
          // Restore persisted cart from PostgreSQL when localStorage is empty (e.g. new browser/login)
          fetch("/api/cart/sync", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              if (!data || !Array.isArray(data.items) || data.items.length === 0) return
              if (cartVersionRef.current !== 0) return
              const restored: CartItem[] = data.items
                .filter((i: any) => i.found)
                .map((i: any) => ({
                  id: i.id,
                  productId: i.productId,
                  name: i.name,
                  category: i.category,
                  imageUrl: i.imageUrl || "",
                  regularPrice: i.regularPrice,
                  discountPrice: i.discountPrice,
                  price: i.price,
                  gstRate: i.gstRate,
                  stock: i.stock,
                  inStock: i.available,
                  selectedColor: i.selectedColor ?? null,
                  selectedPack: i.selectedPack ?? null,
                  unavailableReason: i.unavailableReason ?? null,
                  quantity: i.adjustedQuantity,
                }))
              if (restored.length > 0) {
                setItems(restored)
                persistCartNow(restored)
              }
            })
            .catch(() => {})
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
    const cleanQty = Math.floor(Number(quantity) || 0)
    if (cleanQty < 1) {
      return { ok: false, error: "Quantity must be at least 1." }
    }
    const existingItem = itemsRef.current.find((i) => sameCartItem(i, product))
    const nextRequestedQty = (existingItem?.quantity ?? 0) + cleanQty
    if (product.stock != null && product.stock <= 0) {
      return { ok: false, error: "This product is currently out of stock." }
    }
    if (product.stock != null && product.stock > 0 && nextRequestedQty > product.stock) {
      return { ok: false, error: `Only ${product.stock} unit(s) available in stock.` }
    }

    cartVersionRef.current += 1
    setItems((prev) => {
      const existing = prev.find((i) => sameCartItem(i, product))
      let next: CartItem[]
      scheduleSync()
      if (existing) {
        const nextQty =
          product.stock != null && product.stock > 0
            ? Math.min(existing.quantity + cleanQty, product.stock)
            : existing.quantity + cleanQty
        next = prev.map((i) =>
          sameCartItem(i, product) ? { ...i, ...product, quantity: nextQty } : i
        )
      } else {
        const initialQty =
          product.stock != null && product.stock > 0
            ? Math.min(cleanQty, product.stock)
            : cleanQty
        next = [...prev, { ...product, quantity: initialQty }]
      }
      persistCartNow(next)
      return next
    })

    const variantLabel = formatVariantLabel(product.selectedColor, product.selectedPack)
    queueCartActivity({
      productId: product.productId || product.id,
      productName: product.name,
      variant: variantLabel,
      delta: cleanQty,
      action: "Added",
    })
    scheduleSync()

    return { ok: true }
  }, [queueCartActivity, scheduleSync, persistCartNow])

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

    const variantLabel = formatVariantLabel(removedItem.selectedColor, removedItem.selectedPack)
    queueCartActivity({
      productId: removedItem.productId || removedItem.id,
      productName: removedItem.name,
      variant: variantLabel,
      delta: -removedItem.quantity,
      action: "Removed",
    })
    scheduleSync()
  }, [queueCartActivity, scheduleSync, persistCartNow])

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
        const variantLabel = formatVariantLabel(existing.selectedColor, existing.selectedPack)
        queueCartActivity({
          productId: existing.productId || existing.id,
          productName: existing.name,
          variant: variantLabel,
          delta: -existing.quantity,
          action: "Removed",
        })
      }
      scheduleSync()
      return { ok: true }
    } else {
      if (
        existing?.stock != null &&
        existing.stock > 0 &&
        quantity > existing.stock
      ) {
        return { ok: false, error: `Only ${existing.stock} unit(s) available in stock.` }
      }

      const cappedNext =
        existing?.stock != null && existing.stock > 0 ? Math.min(quantity, existing.stock) : quantity
      cartVersionRef.current += 1
      setItems((prev) => {
        const next = prev.map((i) => {
          if (!matchesTarget(i)) return i
          const capped = i.stock != null && i.stock > 0 ? Math.min(quantity, i.stock) : quantity
          if (capped < 1 && i.quantity >= 1) return i
          return { ...i, quantity: capped }
        })
        persistCartNow(next)
        return next
      })
      if (existing && cappedNext !== existing.quantity) {
        const diff = cappedNext - existing.quantity
        const variantLabel = formatVariantLabel(existing.selectedColor, existing.selectedPack)
        queueCartActivity({
          productId: existing.productId || existing.id,
          productName: existing.name,
          variant: variantLabel,
          delta: diff,
          action: "Updated",
        })
      }
      scheduleSync()
      return { ok: true }
    }
  }, [queueCartActivity, scheduleSync, persistCartNow])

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
    scheduleSync()
  }, [userCartKey, scheduleSync])

  const confirmPriceChanges = useCallback(() => {
    setPriceChangeConfirmed(true)
    setPriceChanges([])
    setStockAdjustments([])
  }, [])

  const syncCart = useCallback(async () => {
    await syncWithServer(itemsRef.current, true)
  }, [syncWithServer])

  const hasUnavailableItems = items.some(
    (i) => i.inStock === false || Boolean(i.unavailableReason)
  )
  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0)
  let rawTaxable = 0
  let rawGst = 0
  let rawWithGst = 0
  for (const item of items) {
    if (item.inStock === false || item.unavailableReason) continue
    const calc = calculateOrderLineGst({
      unitSellingPrice: item.price,
      quantity: item.quantity,
      gstRate: item.gstRate ?? 0,
    })
    rawTaxable += calc.taxableAmount
    rawGst += calc.gstAmount
    rawWithGst += calc.finalProductAmount
  }
  const taxableSubtotal = Math.round(rawTaxable * 100) / 100
  const gstAmount = Math.round(rawGst * 100) / 100
  const totalWithGst = Math.round(rawWithGst * 100) / 100
  const subtotal = taxableSubtotal

  return (
    <CartContext.Provider
      value={{
        items,
        loading,
        syncing,
        totalItems,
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
