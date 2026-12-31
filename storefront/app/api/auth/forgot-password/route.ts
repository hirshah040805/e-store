import { NextResponse } from "next/server"
import crypto from "crypto"
import { z } from "zod"
import { getUserByEmail, appendPasswordReset, logUserActivity } from "@/lib/sheets"
import { sendPasswordResetEmail } from "@/lib/email"
import { rateLimit } from "@/lib/rate-limit"

const forgotSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
})

function isLocalUrl(url: string): boolean {
  const lower = url.toLowerCase()
  return lower.includes("localhost") || lower.includes("127.0.0.1")
}

function normalizeUrl(url: string): string {
  return url.trim().replace(/\/+$/, "")
}

/**
 * Resolves the base application URL for password reset links and external redirects.
 * - Local Development: http://localhost:3000 (or configured local env URL)
 * - Preview / UAT: https://uat.claspo.store (or incoming non-localhost request host)
 * - Production: https://www.claspo.store (never allows localhost or preview URLs)
 */
export function getAppBaseUrl(request?: Request): string {
  const vercelEnv = process.env.VERCEL_ENV // "production" | "preview" | "development" | undefined
  const isProdRuntime = process.env.NODE_ENV === "production" || vercelEnv === "production" || vercelEnv === "preview"

  const candidateEnvUrls = [
    process.env.APP_BASE_URL,
    process.env.APP_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.NEXTAUTH_URL,
    process.env.NEXT_PUBLIC_STORE_URL,
  ]
    .map((u) => (u ? normalizeUrl(u) : ""))
    .filter(Boolean)

  for (const envUrl of candidateEnvUrls) {
    if (isProdRuntime && isLocalUrl(envUrl)) continue
    if (vercelEnv === "production" && envUrl.includes("uat.")) continue
    if (isProdRuntime && envUrl.startsWith("http://")) continue
    return envUrl
  }

  if (request) {
    const origin = request.headers.get("origin")
    if (origin) {
      const cleanOrigin = normalizeUrl(origin)
      if (!isProdRuntime || (!isLocalUrl(cleanOrigin) && cleanOrigin.startsWith("https://"))) {
        return cleanOrigin
      }
    }

    const host = request.headers.get("x-forwarded-host") || request.headers.get("host")
    if (host) {
      const cleanHost = host.split(",")[0].trim()
      if (!isProdRuntime || !isLocalUrl(cleanHost)) {
        const proto = isLocalUrl(cleanHost)
          ? "http"
          : request.headers.get("x-forwarded-proto")?.split(",")[0].trim() || "https"
        return normalizeUrl(`${proto}://${cleanHost}`)
      }
    }
  }

  if (vercelEnv === "production") {
    return "https://www.claspo.store"
  }
  if (vercelEnv === "preview") {
    return process.env.VERCEL_URL
      ? normalizeUrl(`https://${process.env.VERCEL_URL}`)
      : "https://uat.claspo.store"
  }
  if (process.env.NODE_ENV === "production") {
    return "https://www.claspo.store"
  }

  return "http://localhost:3000"
}

export async function POST(request: Request) {
  // Rate limit: max 5 requests per 15 minutes per IP
  const { success, resetAt } = rateLimit(request, { key: "forgot-password", limit: 5, windowMs: 15 * 60_000 })
  if (!success) {
    const retryAfter = Math.ceil((resetAt - Date.now()) / 1000)
    return NextResponse.json(
      { error: `Too many requests. Please try again in ${retryAfter}s.` },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    )
  }

  try {
    const body = await request.json()
    const parsed = forgotSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: "Please provide a valid email address." }, { status: 400 })
    }

    const email = parsed.data.email.toLowerCase()
    const user = await getUserByEmail(email)

    if (!user) {
      return NextResponse.json({
        success: true,
        message: "If an account exists for this email, a password reset link has been sent.",
      })
    }

    // Generate single-use secure random token
    const plainToken = crypto.randomBytes(32).toString("hex")
    // Store only its SHA-256 hash in the Password Reset sheet
    const tokenHash = crypto.createHash("sha256").update(plainToken).digest("hex")
    const resetId = `rst_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString() // 1 hour
    const now = new Date().toISOString()

    await appendPasswordReset({
      resetId,
      userId: user.userId,
      email: user.email,
      tokenHash,
      expiresAt,
      used: "false",
      createdAt: now,
    })

    await logUserActivity(
      user.userId,
      "PASSWORD_RESET_REQUEST",
      `Password reset link requested for ${user.email}`
    ).catch(() => {})

    const baseUrl = getAppBaseUrl(request)
    const resetUrl = `${baseUrl}/reset-password?token=${plainToken}&email=${encodeURIComponent(user.email)}`

    // Send email via Nodemailer
    await sendPasswordResetEmail({
      to: user.email,
      name: user.fullName,
      resetUrl,
    })

    return NextResponse.json({
      success: true,
      message: `A password reset link has been sent to ${user.email}. Please check your inbox.`,
    })
  } catch (err) {
    console.error("Forgot password error:", err)
    return NextResponse.json({ error: "An unexpected error occurred. Please try again." }, { status: 500 })
  }
}
