"use client"

import { useEffect, useRef } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { useSession, getSession } from "next-auth/react"
import { recordCustomerNavigation } from "@/lib/navigation-history"
import { buildLoginUrl } from "@/lib/auth-redirect"
import {
  recordDeviceActivity,
  setupCrossTabLogoutListener,
  type DeviceActivityType,
} from "@/lib/device-activity"

function resolveDeviceActivityType(pathname: string): {
  type: DeviceActivityType
  metadata?: Record<string, string>
} {
  if (pathname === "/") {
    return { type: "OPENED_HOME" }
  }
  if (pathname === "/products" || pathname === "/shop") {
    return { type: "OPENED_CATALOG" }
  }
  if (pathname.startsWith("/products/")) {
    const handle = pathname.replace(/^\/products\//, "").split("/")[0] || ""
    return {
      type: "VIEWED_PRODUCT_DETAIL",
      metadata: { handle },
    }
  }
  if (pathname === "/cart") {
    return { type: "OPENED_CART" }
  }
  if (pathname === "/wishlist") {
    return { type: "OPENED_WISHLIST" }
  }
  if (pathname === "/account" || pathname === "/profile") {
    return { type: "OPENED_PROFILE" }
  }
  if (pathname === "/checkout") {
    return { type: "OPENED_CHECKOUT" }
  }
  return { type: "PAGE_NAVIGATION" }
}

export default function StoreNavigationTracker() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { data: session, update } = useSession()
  const lastRecordedRef = useRef<string>("")
  const scrollPositionsRef = useRef<Map<string, number>>(new Map())
  const currentKeyRef = useRef<string>("")
  const prevPathnameRef = useRef<string>("")
  const lastHistoryActionRef = useRef<"push" | "replace" | "pop" | null>(null)
  const isInitialMountRef = useRef(true)
  const restoreCleanupRef = useRef<(() => void) | null>(null)

  // Centralized Smart Scroll Position Management
  useEffect(() => {
    if (typeof window === "undefined") return

    const prevScrollRestoration = window.history.scrollRestoration
    window.history.scrollRestoration = "manual"

    const saveCurrentScroll = () => {
      if (currentKeyRef.current) {
        scrollPositionsRef.current.set(currentKeyRef.current, window.scrollY)
      }
    }

    const origPushState = window.history.pushState.bind(window.history)
    const origReplaceState = window.history.replaceState.bind(window.history)

    window.history.pushState = function (...args) {
      saveCurrentScroll()
      lastHistoryActionRef.current = "push"
      return origPushState(...args)
    }

    window.history.replaceState = function (...args) {
      saveCurrentScroll()
      lastHistoryActionRef.current = "replace"
      return origReplaceState(...args)
    }

    const handlePopState = () => {
      lastHistoryActionRef.current = "pop"
    }

    const handleScroll = () => {
      saveCurrentScroll()
    }

    window.addEventListener("popstate", handlePopState)
    window.addEventListener("scroll", handleScroll, { passive: true })
    window.addEventListener("pagehide", saveCurrentScroll)

    return () => {
      window.history.pushState = origPushState
      window.history.replaceState = origReplaceState
      window.history.scrollRestoration = prevScrollRestoration
      window.removeEventListener("popstate", handlePopState)
      window.removeEventListener("scroll", handleScroll)
      window.removeEventListener("pagehide", saveCurrentScroll)
      if (restoreCleanupRef.current) {
        restoreCleanupRef.current()
        restoreCleanupRef.current = null
      }
    }
  }, [])

  // Re-validate session on browser Back/Forward cache (bfcache) restore
  useEffect(() => {
    const PROTECTED_PREFIXES = ["/account", "/checkout", "/track-order", "/wallet", "/profile", "/cart", "/wishlist"]
    const handlePageShow = async (e: PageTransitionEvent) => {
      if (!e.persisted) return
      const freshSession = await getSession()
      void update()
      const currentPath = `${window.location.pathname || "/"}${window.location.search || ""}`
      if (!freshSession?.user && PROTECTED_PREFIXES.some((p) => (window.location.pathname || "/").startsWith(p))) {
        window.location.replace(buildLoginUrl(currentPath))
      }
    }
    window.addEventListener("pageshow", handlePageShow)
    return () => window.removeEventListener("pageshow", handlePageShow)
  }, [update])

  // Setup cross-tab sync listener to clear local device activity cache on logout
  useEffect(() => {
    const cleanup = setupCrossTabLogoutListener()
    return cleanup
  }, [])

  useEffect(() => {
    if (!pathname) return
    const queryString = searchParams ? searchParams.toString() : ""
    const fullUrl = queryString ? `${pathname}?${queryString}` : pathname

    // Cancel any pending scroll restoration from a previous navigation
    if (restoreCleanupRef.current) {
      restoreCleanupRef.current()
      restoreCleanupRef.current = null
    }

    if (isInitialMountRef.current) {
      isInitialMountRef.current = false
      currentKeyRef.current = fullUrl
      prevPathnameRef.current = pathname
      if (!window.location.hash) {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" })
      }
    } else if (fullUrl !== currentKeyRef.current) {
      const action = lastHistoryActionRef.current
      lastHistoryActionRef.current = null
      const pathnameChanged = pathname !== prevPathnameRef.current
      currentKeyRef.current = fullUrl
      prevPathnameRef.current = pathname

      if (action === "pop") {
        const targetY = scrollPositionsRef.current.get(fullUrl) ?? 0
        if (targetY > 0) {
          let cancelled = false
          let attempts = 0
          const maxAttempts = 30
          let timerId: number | null = null
          let rafId: number | null = null

          const cancelRestore = () => {
            cancelled = true
            if (timerId !== null) window.clearTimeout(timerId)
            if (rafId !== null) window.cancelAnimationFrame(rafId)
            window.removeEventListener("wheel", cancelRestore)
            window.removeEventListener("touchstart", cancelRestore)
            window.removeEventListener("keydown", cancelRestore)
          }

          window.addEventListener("wheel", cancelRestore, { passive: true, once: true })
          window.addEventListener("touchstart", cancelRestore, { passive: true, once: true })
          window.addEventListener("keydown", cancelRestore, { passive: true, once: true })
          restoreCleanupRef.current = cancelRestore

          const tryRestore = () => {
            if (cancelled) return
            window.scrollTo({ top: targetY, left: 0, behavior: "instant" })
            attempts += 1
            const reached = Math.abs(window.scrollY - targetY) <= 2
            if (reached || attempts >= maxAttempts) {
              cancelRestore()
              restoreCleanupRef.current = null
              return
            }
            timerId = window.setTimeout(() => {
              rafId = window.requestAnimationFrame(tryRestore)
            }, 32)
          }

          rafId = window.requestAnimationFrame(tryRestore)
        } else if (!window.location.hash) {
          window.scrollTo({ top: 0, left: 0, behavior: "instant" })
        }
      } else if (pathnameChanged || action === "push") {
        if (!window.location.hash) {
          window.scrollTo({ top: 0, left: 0, behavior: "instant" })
        }
      }
    }

    if (fullUrl !== lastRecordedRef.current) {
      lastRecordedRef.current = fullUrl

      // 1. In-app navigation history stack (for Back buttons)
      recordCustomerNavigation(fullUrl)

      // 2. Local device activity caching (IndexedDB only, never sent to server/sheets)
      const userId = (session?.user as any)?.id || session?.user?.email?.toLowerCase() || "guest"
      const { type, metadata } = resolveDeviceActivityType(pathname)
      const meta = {
        ...(metadata || {}),
        ...(queryString ? { query: queryString } : {}),
      }
      void recordDeviceActivity(type, pathname, meta, userId)

      // 3. Server-side anonymous visit tracking (excludes PM routes)
      if (
        !pathname.startsWith("/secure-product-manager") &&
        !pathname.startsWith("/secure-product-login")
      ) {
        void fetch("/api/analytics/visit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ page: pathname }),
          keepalive: true,
        }).catch(() => {})
      }
    }
  }, [pathname, searchParams, session])

  return null
}
