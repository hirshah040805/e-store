/**
 * @file lib/navigation-history.ts
 * @description Utilities for tracking customer navigation history in sessionStorage
 * and computing safe customer-side back destinations with sensible fallbacks.
 */

const STORAGE_KEY = "claspo_customer_nav_history"
const SCROLL_STORAGE_KEY = "claspo_scroll_positions"
const ENTRY_SCROLL_STORAGE_KEY = "claspo_entry_scroll_positions"
const PENDING_RESTORE_KEY = "claspo_pending_scroll_restore"
const MAX_HISTORY_LENGTH = 15
const MAX_SCROLL_ENTRIES = 40

/**
 * Checks whether a pathname is an allowed customer-side route.
 * Excludes:
 * - Private product manager portal (/secure-product-manager, /secure-product-login)
 * - API routes (/api/*)
 * - NextAuth auth callback/signin internal pages
 * - External URLs
 */
export function isAllowedCustomerPath(urlOrPath: string): boolean {
  if (!urlOrPath || typeof urlOrPath !== "string") return false

  let path = urlOrPath.trim()

  // Handle absolute URLs matching current origin
  if (path.startsWith("http://") || path.startsWith("https://")) {
    try {
      const parsed = new URL(path)
      if (typeof window !== "undefined" && parsed.origin !== window.location.origin) {
        return false
      }
      path = parsed.pathname + parsed.search
    } catch {
      return false
    }
  }

  // Must be relative path starting with /
  if (!path.startsWith("/")) return false

  const cleanPath = path.toLowerCase()

  // Disallow portal, auth, and internal routes
  if (
    cleanPath.startsWith("/secure-product-manager") ||
    cleanPath.startsWith("/secure-product-login") ||
    cleanPath.startsWith("/api/") ||
    cleanPath.startsWith("/_next/") ||
    cleanPath === "/login" ||
    cleanPath.startsWith("/login?") ||
    cleanPath.startsWith("/login/") ||
    cleanPath === "/signup" ||
    cleanPath.startsWith("/signup?") ||
    cleanPath.startsWith("/signup/") ||
    cleanPath === "/forgot-password" ||
    cleanPath.startsWith("/forgot-password?") ||
    cleanPath === "/reset-password" ||
    cleanPath.startsWith("/reset-password?") ||
    cleanPath === "/auth" ||
    cleanPath.startsWith("/auth/") ||
    cleanPath.startsWith("/auth?")
  ) {
    return false
  }

  return true
}

/**
 * Push current route into session storage history.
 * Called automatically by StoreNavigationTracker on route changes.
 */
export function recordCustomerNavigation(currentPathWithSearch: string): void {
  if (typeof window === "undefined") return
  if (!isAllowedCustomerPath(currentPathWithSearch)) return

  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    let history: string[] = raw ? JSON.parse(raw) : []
    if (!Array.isArray(history)) history = []

    // Don't record consecutive identical paths
    if (history.length > 0 && history[history.length - 1] === currentPathWithSearch) {
      return
    }

    history.push(currentPathWithSearch)
    if (history.length > MAX_HISTORY_LENGTH) {
      history = history.slice(-MAX_HISTORY_LENGTH)
    }

    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(history))
  } catch {
    // sessionStorage quota or security restriction
  }
}

/**
 * Pop the previous valid customer page before currentPath.
 */
export function getPreviousCustomerPath(currentPathWithSearch: string): string | null {
  if (typeof window === "undefined") return null

  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    let history: string[] = JSON.parse(raw)
    if (!Array.isArray(history) || history.length === 0) return null

    // Look backwards from end for an entry that is different from currentPathWithSearch
    for (let i = history.length - 1; i >= 0; i--) {
      const entry = history[i]
      if (entry && entry !== currentPathWithSearch && isAllowedCustomerPath(entry)) {
        return entry
      }
    }
  } catch {}

  return null
}

/**
 * Remove the current route from the top of the history stack when navigating back.
 */
export function popCustomerNavigation(currentPathWithSearch: string): void {
  if (typeof window === "undefined") return
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const history: string[] = JSON.parse(raw)
    if (!Array.isArray(history) || history.length === 0) return
    if (history[history.length - 1] === currentPathWithSearch) {
      history.pop()
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(history))
    }
  } catch {}
}

export function loadSavedScrollPositions(byEntry = false): Map<string, number> {
  const map = new Map<string, number>()
  if (typeof window === "undefined") return map
  try {
    const raw = sessionStorage.getItem(byEntry ? ENTRY_SCROLL_STORAGE_KEY : SCROLL_STORAGE_KEY)
    if (!raw) return map
    const entries = JSON.parse(raw)
    if (Array.isArray(entries)) {
      for (const [k, v] of entries) {
        if (typeof k === "string" && typeof v === "number" && Number.isFinite(v) && v >= 0) {
          map.set(k, v)
        }
      }
    }
  } catch {}
  return map
}

export function persistScrollPositions(map: Map<string, number>, byEntry = false): void {
  if (typeof window === "undefined") return
  try {
    const entries = Array.from(map.entries()).slice(-MAX_SCROLL_ENTRIES)
    sessionStorage.setItem(
      byEntry ? ENTRY_SCROLL_STORAGE_KEY : SCROLL_STORAGE_KEY,
      JSON.stringify(entries)
    )
  } catch {}
}

export function markPendingScrollRestore(targetPathWithSearch: string): void {
  if (typeof window === "undefined") return
  try {
    sessionStorage.setItem(PENDING_RESTORE_KEY, targetPathWithSearch)
  } catch {}
}

export function consumePendingScrollRestore(currentPathWithSearch: string): boolean {
  if (typeof window === "undefined") return false
  try {
    const pending = sessionStorage.getItem(PENDING_RESTORE_KEY)
    if (pending && pending === currentPathWithSearch) {
      sessionStorage.removeItem(PENDING_RESTORE_KEY)
      return true
    }
  } catch {}
  return false
}

export function clearPendingScrollRestore(): void {
  if (typeof window === "undefined") return
  try {
    sessionStorage.removeItem(PENDING_RESTORE_KEY)
  } catch {}
}

/**
 * Clear customer navigation history from sessionStorage (e.g. on logout).
 */
export function clearCustomerNavigation(): void {
  if (typeof window === "undefined") return
  try {
    sessionStorage.removeItem(STORAGE_KEY)
    sessionStorage.removeItem(SCROLL_STORAGE_KEY)
    sessionStorage.removeItem(ENTRY_SCROLL_STORAGE_KEY)
    sessionStorage.removeItem(PENDING_RESTORE_KEY)
  } catch {}
}
