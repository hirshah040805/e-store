const AUTH_PAGE_PREFIXES = [
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
]

function isAuthRoute(pathname: string): boolean {
  return AUTH_PAGE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

/**
 * Validates a post-login redirect URL so only safe, internal app paths are allowed.
 * Rejects protocol-relative URLs, external origins, control characters, and auth loops.
 */
export function sanitizeCallbackUrl(
  rawUrl?: string | null,
  fallback = "/"
): string {
  const safeFallback = fallback.startsWith("/") && !fallback.startsWith("//") ? fallback : "/"
  if (!rawUrl || typeof rawUrl !== "string") return safeFallback

  const trimmed = rawUrl.trim()
  if (!trimmed || /[\u0000-\u001F\u007F\\]/.test(trimmed)) {
    return safeFallback
  }

  let candidatePath = trimmed
  if (!trimmed.startsWith("/")) {
    if (typeof window === "undefined") {
      return safeFallback
    }
    try {
      const parsed = new URL(trimmed)
      if (parsed.origin !== window.location.origin) {
        return safeFallback
      }
      candidatePath = `${parsed.pathname}${parsed.search}${parsed.hash}`
    } catch {
      return safeFallback
    }
  } else if (trimmed.startsWith("//")) {
    return safeFallback
  }

  try {
    const parsed = new URL(candidatePath, "https://claspo.local")
    if (parsed.origin !== "https://claspo.local") {
      return safeFallback
    }
    if (isAuthRoute(parsed.pathname)) {
      return safeFallback
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return safeFallback
  }
}

export function getCurrentRequestedPath(fallback = "/"): string {
  if (typeof window === "undefined") {
    return sanitizeCallbackUrl(fallback, "/")
  }
  const current = `${window.location.pathname || "/"}${window.location.search || ""}`
  return sanitizeCallbackUrl(current, fallback)
}

export function buildLoginUrl(callbackUrl: string, message?: string): string {
  const safeTarget = sanitizeCallbackUrl(callbackUrl, "/")
  const params = new URLSearchParams()
  if (safeTarget && safeTarget !== "/") {
    params.set("callbackUrl", safeTarget)
  }
  if (message) {
    params.set("message", message)
  }
  const qs = params.toString()
  return qs ? `/login?${qs}` : "/login"
}
