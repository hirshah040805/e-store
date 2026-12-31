"use client"

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react"
import { useSession } from "next-auth/react"

type IdOrIds = string | Array<string | undefined | null>

interface WishlistContextType {
  wishlist: string[]
  wishlistCount: number
  loading: boolean
  toggleWishlist: (id: string, aliases?: Array<string | undefined | null>) => void
  addToWishlist: (id: string, aliases?: Array<string | undefined | null>) => Promise<boolean>
  removeFromWishlist: (id: string, aliases?: Array<string | undefined | null>) => void
  isInWishlist: (idOrIds: IdOrIds) => boolean
}

const WishlistContext = createContext<WishlistContextType>({
  wishlist: [],
  wishlistCount: 0,
  loading: true,
  toggleWishlist: () => {},
  addToWishlist: async () => false,
  removeFromWishlist: () => {},
  isInWishlist: () => false,
})

const LEGACY_STORAGE_KEY = "claspo_wishlist_v1"
const GUEST_STORAGE_KEY = "claspo_wishlist_v1_guest"

function normalizeIds(idOrIds: IdOrIds): string[] {
  const arr = Array.isArray(idOrIds) ? idOrIds : [idOrIds]
  return Array.from(new Set(arr.map((s) => (s || "").trim()).filter(Boolean)))
}

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession()
  const [wishlist, setWishlist] = useState<string[]>([])
  const [aliasMap, setAliasMap] = useState<Record<string, string[]>>({})
  const [loading, setLoading] = useState(true)

  const userKey =
    (session?.user as any)?.id || session?.user?.email?.toLowerCase() || null
  const storageKey = userKey ? `claspo_wishlist_v1_${userKey}` : GUEST_STORAGE_KEY

  const wishlistRef = useRef<string[]>([])
  wishlistRef.current = wishlist
  const aliasMapRef = useRef<Record<string, string[]>>({})
  aliasMapRef.current = aliasMap
  const versionRef = useRef(0)

  const persist = useCallback(
    (next: string[]) => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(next))
      } catch {
        // ignore storage quota errors
      }
    },
    [storageKey]
  )

  const applyServerItems = useCallback(
    (serverItems: Array<{ productId: string; slug?: string }>, reqVersion?: number) => {
      if (typeof reqVersion === "number" && reqVersion < versionRef.current) {
        return
      }
      const nextIds: string[] = []
      const nextAliases: Record<string, string[]> = {}
      for (const item of serverItems) {
        const pid = (item.productId || "").trim()
        const slug = (item.slug || "").trim()
        if (!pid) continue
        nextIds.push(pid)
        const group = Array.from(new Set([pid, slug].filter(Boolean)))
        for (const key of group) {
          nextAliases[key] = group
        }
      }
      const deduped = Array.from(new Set(nextIds))
      wishlistRef.current = deduped
      aliasMapRef.current = nextAliases
      setWishlist(deduped)
      setAliasMap(nextAliases)
      persist(deduped)
    },
    [persist]
  )

  useEffect(() => {
    if (status === "loading") {
      setLoading(true)
      return
    }

    let active = true
    const reqVersion = ++versionRef.current

    try {
      const saved = localStorage.getItem(storageKey)
      let items: string[] = saved ? JSON.parse(saved) : []
      if (!Array.isArray(items)) items = []

      if (userKey) {
        const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY)
        const guestRaw = localStorage.getItem(GUEST_STORAGE_KEY)
        const extra: string[] = [
          ...(legacyRaw ? JSON.parse(legacyRaw) : []),
          ...(guestRaw ? JSON.parse(guestRaw) : []),
        ]
        if (Array.isArray(extra) && extra.length > 0) {
          items = Array.from(new Set([...items, ...extra]))
          localStorage.setItem(storageKey, JSON.stringify(items))
          localStorage.removeItem(LEGACY_STORAGE_KEY)
          localStorage.removeItem(GUEST_STORAGE_KEY)
        }
      }

      setWishlist(items)
    } catch {
      setWishlist([])
    }

    if (!userKey) {
      setLoading(false)
      return
    }

    fetch("/api/wishlist", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.items)) return
        applyServerItems(data.items, reqVersion)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [storageKey, userKey, status, applyServerItems])

  const matchesWishlist = useCallback(
    (idOrIds: IdOrIds, currentList: string[], aliases: Record<string, string[]>): boolean => {
      const candidates = normalizeIds(idOrIds)
      if (candidates.length === 0) return false
      const expanded = new Set<string>(candidates)
      for (const c of candidates) {
        for (const a of aliases[c] || []) {
          expanded.add(a)
        }
      }
      return currentList.some((entry) => {
        if (expanded.has(entry)) return true
        const entryAliases = aliases[entry] || []
        return entryAliases.some((a) => expanded.has(a))
      })
    },
    []
  )

  const isInWishlist = useCallback(
    (idOrIds: IdOrIds) => matchesWishlist(idOrIds, wishlist, aliasMap),
    [wishlist, aliasMap, matchesWishlist]
  )

  const logActivity = (id: string, isAdding: boolean) => {
    const activityType = isAdding ? "WISHLIST_ADD" : "WISHLIST_REMOVE"
    fetch("/api/activity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activityType,
        action: isAdding ? "Added" : "Removed",
        description: `${isAdding ? "Added" : "Removed"} item (${id}) ${isAdding ? "to" : "from"} wishlist`,
        productId: id,
        quantity: 1,
        idempotencyKey: `${activityType}:${id}:${Math.floor(Date.now() / 1000)}`,
      }),
    }).catch(() => {})
  }

  const addToWishlist = useCallback(
    async (id: string, aliases: Array<string | undefined | null> = []): Promise<boolean> => {
      const allIds = normalizeIds([id, ...aliases])
      const primaryId = allIds[0]
      if (!primaryId) return false

      const alreadyIn = matchesWishlist(allIds, wishlistRef.current, aliasMapRef.current)
      const reqVersion = ++versionRef.current

      if (!alreadyIn) {
        const next = Array.from(new Set([...wishlistRef.current, primaryId]))
        wishlistRef.current = next
        setWishlist(next)
        persist(next)
      }

      if (!userKey) {
        if (!alreadyIn) logActivity(primaryId, true)
        return true
      }

      try {
        const res = await fetch("/api/wishlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId: primaryId, action: "add" }),
        })
        const data = await res.json().catch(() => null)
        if (!res.ok || !data?.success) {
          return false
        }
        if (Array.isArray(data.items)) {
          applyServerItems(data.items, reqVersion)
        }
        if (!alreadyIn) logActivity(data.productId || primaryId, true)
        return true
      } catch {
        return false
      }
    },
    [userKey, matchesWishlist, persist, applyServerItems]
  )

  const toggleWishlist = useCallback(
    (id: string, aliases: Array<string | undefined | null> = []) => {
      const allIds = normalizeIds([id, ...aliases])
      const primaryId = allIds[0]
      if (!primaryId) return

      const exists = matchesWishlist(allIds, wishlistRef.current, aliasMapRef.current)
      const isAdding = !exists
      const reqVersion = ++versionRef.current

      const expandedSet = new Set<string>(allIds)
      for (const c of allIds) {
        for (const a of aliasMapRef.current[c] || []) {
          expandedSet.add(a)
        }
      }

      setWishlist((prev) => {
        const next = isAdding
          ? Array.from(new Set([...prev, primaryId]))
          : prev.filter((item) => !expandedSet.has(item))
        wishlistRef.current = next
        persist(next)
        return next
      })

      logActivity(primaryId, isAdding)

      if (userKey) {
        fetch("/api/wishlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: primaryId,
            action: isAdding ? "add" : "remove",
          }),
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data && Array.isArray(data.items)) {
              applyServerItems(data.items, reqVersion)
            }
          })
          .catch(() => {})
      }
    },
    [userKey, matchesWishlist, persist, applyServerItems]
  )

  const removeFromWishlist = useCallback(
    (id: string, aliases: Array<string | undefined | null> = []) => {
      const allIds = normalizeIds([id, ...aliases])
      const primaryId = allIds[0]
      if (!primaryId) return
      if (!matchesWishlist(allIds, wishlistRef.current, aliasMapRef.current)) return

      const reqVersion = ++versionRef.current
      const expandedSet = new Set<string>(allIds)
      for (const c of allIds) {
        for (const a of aliasMapRef.current[c] || []) {
          expandedSet.add(a)
        }
      }

      setWishlist((prev) => {
        const next = prev.filter((item) => !expandedSet.has(item))
        wishlistRef.current = next
        persist(next)
        return next
      })

      logActivity(primaryId, false)

      if (userKey) {
        fetch("/api/wishlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId: primaryId, action: "remove" }),
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data && Array.isArray(data.items)) {
              applyServerItems(data.items, reqVersion)
            }
          })
          .catch(() => {})
      }
    },
    [userKey, matchesWishlist, persist, applyServerItems]
  )

  return (
    <WishlistContext.Provider
      value={{
        wishlist,
        wishlistCount: wishlist.length,
        loading,
        toggleWishlist,
        addToWishlist,
        removeFromWishlist,
        isInWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  )
}

export function useWishlist() {
  return useContext(WishlistContext)
}
