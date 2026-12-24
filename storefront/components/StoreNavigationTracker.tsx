"use client"

import { useEffect, useRef } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { useSession, getSession } from "next-auth/react"
import {
  clearPendingScrollRestore,
  consumePendingScrollRestore,
  loadSavedScrollPositions,
  persistScrollPositions,
  recordCustomerNavigation,
} from "@/lib/navigation-history"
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
  const entryScrollPositionsRef = useRef<Map<string, number>>(new Map())
  const currentKeyRef = useRef<string>("")
  const currentEntryIdRef = useRef<string>("")
  const pendingPopEntryIdRef = useRef<string | null>(null)
  const prevPathnameRef = useRef<string>("")
  const lastHistoryActionRef = useRef<"push" | "replace" | "pop" | null>(null)
  const isNavigatingRef = useRef(false)
  const isRestoringRef = useRef(false)
  const hasAppliedRestoreRef = useRef(false)
  const restoreTargetYRef = useRef(0)
  const isInitialMountRef = useRef(true)
  const restoreCleanupRef = useRef<(() => void) | null>(null)

  const nextEntryId = () =>
    `nav_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`

  // Centralized Smart Scroll Position Management
  useEffect(() => {
    if (typeof window === "undefined") return

    const prevScrollRestoration = window.history.scrollRestoration
    window.history.scrollRestoration = "manual"

    scrollPositionsRef.current = loadSavedScrollPositions(false)
    entryScrollPositionsRef.current = loadSavedScrollPositions(true)

    const saveCurrentScroll = (persist = false, force = false) => {
      if (isNavigatingRef.current) return
      if (!force && isRestoringRef.current) return
      const y = window.scrollY
      if (currentKeyRef.current) {
        scrollPositionsRef.current.set(currentKeyRef.current, y)
      }
      if (currentEntryIdRef.current) {
        entryScrollPositionsRef.current.set(currentEntryIdRef.current, y)
      }
      if (persist) {
        persistScrollPositions(scrollPositionsRef.current, false)
        persistScrollPositions(entryScrollPositionsRef.current, true)
      }
    }

    const nativeReplaceState = History.prototype.replaceState

    // Ensure the initial history entry has an ID
    const existingId = (window.history.state as any)?.__claspoEntryId
    if (typeof existingId === "string" && existingId) {
      currentEntryIdRef.current = existingId
    } else {
      const initId = nextEntryId()
      currentEntryIdRef.current = initId
      try {
        nativeReplaceState.call(
          window.history,
          {
            ...(window.history.state && typeof window.history.state === "object"
              ? window.history.state
              : {}),
            __claspoEntryId: initId,
          },
          "",
          window.location.href
        )
      } catch {}
    }

    // Capture-phase click listener saves scroll synchronously BEFORE Next.js <Link> or router navigates
    const handlePointerOrClickCapture = (e: Event) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (!target.closest(".claspo-back-btn")) {
        clearPendingScrollRestore()
      }
      if (target.closest("a[href], button, [role='link']")) {
        if (hasAppliedRestoreRef.current) {
          isRestoringRef.current = false
          if (restoreCleanupRef.current) {
            restoreCleanupRef.current()
            restoreCleanupRef.current = null
          }
        }
        saveCurrentScroll(true, true)
      }
    }

    const handlePopState = (e: PopStateEvent) => {
      isNavigatingRef.current = true
      isRestoringRef.current = true
      hasAppliedRestoreRef.current = false
      lastHistoryActionRef.current = "pop"
      const poppedId = (e.state as any)?.__claspoEntryId
      pendingPopEntryIdRef.current = typeof poppedId === "string" ? poppedId : null
      if (typeof poppedId === "string" && poppedId) {
        currentEntryIdRef.current = poppedId
      }
    }

    const handleScroll = () => {
      if (
        isRestoringRef.current &&
        hasAppliedRestoreRef.current &&
        Math.abs(window.scrollY - restoreTargetYRef.current) > 10 &&
        window.scrollY > 0
      ) {
        isRestoringRef.current = false
        if (restoreCleanupRef.current) {
          restoreCleanupRef.current()
          restoreCleanupRef.current = null
        }
      }
      saveCurrentScroll(false, false)
    }

    const handlePageHide = () => {
      saveCurrentScroll(true, true)
    }

    document.addEventListener("click", handlePointerOrClickCapture, true)
    window.addEventListener("popstate", handlePopState)
    window.addEventListener("scroll", handleScroll, { passive: true })
    window.addEventListener("pagehide", handlePageHide)

    return () => {
      window.history.scrollRestoration = prevScrollRestoration
      document.removeEventListener("click", handlePointerOrClickCapture, true)
      window.removeEventListener("popstate", handlePopState)
      window.removeEventListener("scroll", handleScroll)
      window.removeEventListener("pagehide", handlePageHide)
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
      isNavigatingRef.current = false
      isRestoringRef.current = false
      currentKeyRef.current = fullUrl
      prevPathnameRef.current = pathname
      if (!window.location.hash) {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" })
      }
    } else if (fullUrl !== currentKeyRef.current) {
      const action = lastHistoryActionRef.current
      const poppedEntryId = pendingPopEntryIdRef.current
      lastHistoryActionRef.current = null
      pendingPopEntryIdRef.current = null
      isNavigatingRef.current = false
      const pathnameChanged = pathname !== prevPathnameRef.current
      currentKeyRef.current = fullUrl
      prevPathnameRef.current = pathname

      const shouldRestoreScroll =
        action === "pop" || consumePendingScrollRestore(fullUrl)

      // Tag new history entries that don't yet have our entry ID
      const stateEntryId = (window.history.state as any)?.__claspoEntryId
      if (typeof stateEntryId === "string" && stateEntryId) {
        currentEntryIdRef.current = stateEntryId
      } else {
        const freshId = nextEntryId()
        currentEntryIdRef.current = freshId
        try {
          History.prototype.replaceState.call(
            window.history,
            {
              ...(window.history.state && typeof window.history.state === "object"
                ? window.history.state
                : {}),
              __claspoEntryId: freshId,
            },
            "",
            window.location.href
          )
        } catch {}
      }

      if (shouldRestoreScroll) {
        const entryY = poppedEntryId
          ? entryScrollPositionsRef.current.get(poppedEntryId)
          : undefined
        const targetY =
          entryY !== undefined
            ? entryY
            : (scrollPositionsRef.current.get(fullUrl) ?? 0)

        if (targetY > 0) {
          isRestoringRef.current = true
          ;(window as any).__claspoRestoringScroll = true
          hasAppliedRestoreRef.current = false
          restoreTargetYRef.current = targetY
          let cancelled = false
          let settleTimer: number | null = null
          let maxTimer: number | null = null
          let rafId: number | null = null
          let resizeObserver: ResizeObserver | null = null
          let mutationObserver: MutationObserver | null = null

          const finishRestore = () => {
            if (cancelled) return
            cancelled = true
            isRestoringRef.current = false
            ;(window as any).__claspoRestoringScroll = false
            hasAppliedRestoreRef.current = false
            if (settleTimer !== null) window.clearTimeout(settleTimer)
            if (maxTimer !== null) window.clearTimeout(maxTimer)
            if (rafId !== null) window.cancelAnimationFrame(rafId)
            resizeObserver?.disconnect()
            mutationObserver?.disconnect()
            window.removeEventListener("wheel", finishRestore)
            window.removeEventListener("touchstart", finishRestore)
            window.removeEventListener("keydown", finishRestore)
            restoreCleanupRef.current = null
          }

          window.addEventListener("wheel", finishRestore, { passive: true, once: true })
          window.addEventListener("touchstart", finishRestore, { passive: true, once: true })
          window.addEventListener("keydown", finishRestore, { passive: true, once: true })
          restoreCleanupRef.current = finishRestore

          const applyScrollIfReady = () => {
            if (cancelled) return
            const loaderActive = Boolean(document.querySelector("main .claspo-loader-wrapper"))
            if (loaderActive) return

            const maxScrollable = Math.max(
              0,
              document.documentElement.scrollHeight - window.innerHeight
            )
            if (maxScrollable >= targetY - 4 || !loaderActive) {
              window.scrollTo({ top: targetY, left: 0, behavior: "instant" })
              hasAppliedRestoreRef.current = true
            }

            if (Math.abs(window.scrollY - targetY) <= 4) {
              if (settleTimer !== null) window.clearTimeout(settleTimer)
              settleTimer = window.setTimeout(finishRestore, 350)
            }
          }

          if (typeof ResizeObserver !== "undefined") {
            resizeObserver = new ResizeObserver(() => {
              rafId = window.requestAnimationFrame(applyScrollIfReady)
            })
            resizeObserver.observe(document.documentElement)
          }
          if (typeof MutationObserver !== "undefined") {
            mutationObserver = new MutationObserver(() => {
              rafId = window.requestAnimationFrame(applyScrollIfReady)
            })
            mutationObserver.observe(document.body, { childList: true, subtree: true })
          }

          rafId = window.requestAnimationFrame(applyScrollIfReady)
          maxTimer = window.setTimeout(finishRestore, 3500)
        } else {
          isRestoringRef.current = false
          if (!window.location.hash) {
            window.scrollTo({ top: 0, left: 0, behavior: "instant" })
          }
        }
      } else if (pathnameChanged || action === "push") {
        isRestoringRef.current = false
        ;(window as any).__claspoRestoringScroll = false
        if (!window.location.hash) {
          const scrollToTopNow = () => {
            window.scrollTo({ top: 0, left: 0, behavior: "instant" })
          }
          scrollToTopNow()
          let stopped = false
          let rafId = 0
          let settleTimer: number | null = null
          let maxTimer: number | null = null
          let resizeObserver: ResizeObserver | null = null
          let mutationObserver: MutationObserver | null = null

          const stopTop = () => {
            if (stopped) return
            stopped = true
            window.cancelAnimationFrame(rafId)
            if (settleTimer !== null) window.clearTimeout(settleTimer)
            if (maxTimer !== null) window.clearTimeout(maxTimer)
            resizeObserver?.disconnect()
            mutationObserver?.disconnect()
            window.removeEventListener("scroll", enforceTop)
            window.removeEventListener("wheel", stopTop)
            window.removeEventListener("touchstart", stopTop)
            window.removeEventListener("keydown", stopTop)
            if (restoreCleanupRef.current === stopTop) {
              restoreCleanupRef.current = null
            }
          }

          window.addEventListener("wheel", stopTop, { passive: true, once: true })
          window.addEventListener("touchstart", stopTop, { passive: true, once: true })
          window.addEventListener("keydown", stopTop, { passive: true, once: true })
          restoreCleanupRef.current = stopTop

          const enforceTop = () => {
            if (stopped) return
            const loaderActive = Boolean(document.querySelector("main .claspo-loader-wrapper"))
            if (window.scrollY !== 0) {
              scrollToTopNow()
            }
            if (!loaderActive && window.scrollY === 0) {
              if (settleTimer !== null) window.clearTimeout(settleTimer)
              settleTimer = window.setTimeout(stopTop, 180)
            }
          }

          window.addEventListener("scroll", enforceTop, { passive: true })

          if (typeof ResizeObserver !== "undefined") {
            resizeObserver = new ResizeObserver(() => {
              rafId = window.requestAnimationFrame(enforceTop)
            })
            resizeObserver.observe(document.documentElement)
          }
          if (typeof MutationObserver !== "undefined") {
            mutationObserver = new MutationObserver(() => {
              rafId = window.requestAnimationFrame(enforceTop)
            })
            mutationObserver.observe(document.body, { childList: true, subtree: true })
          }

          rafId = window.requestAnimationFrame(enforceTop)
          maxTimer = window.setTimeout(stopTop, 3500)
        }
      } else {
        isRestoringRef.current = false
        ;(window as any).__claspoRestoringScroll = false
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
