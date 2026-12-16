import { NextRequest, NextResponse } from "next/server"
import NextAuth from "next-auth"
import { authOptions, isGoogleOAuthConfigured } from "@/lib/auth"

const handler = NextAuth(authOptions)

function handleUnconfiguredGoogleAuth(req: NextRequest): NextResponse | null {
  const pathname = req.nextUrl.pathname
  if (
    !isGoogleOAuthConfigured() &&
    (pathname.endsWith("/signin/google") || pathname.endsWith("/callback/google"))
  ) {
    console.error("[Auth][Google] Google Sign-In requested while OAuth credentials are not configured.")
    const accept = req.headers.get("accept") || ""
    if (accept.includes("application/json")) {
      return NextResponse.json(
        { error: "Google Sign-In is not configured on this deployment." },
        { status: 503 }
      )
    }
    return NextResponse.redirect(new URL("/login?error=Configuration", req.url))
  }
  return null
}

export async function GET(req: NextRequest, context: { params: Promise<{ nextauth: string[] }> }) {
  const blocked = handleUnconfiguredGoogleAuth(req)
  if (blocked) return blocked
  return handler(req, context)
}

export async function POST(req: NextRequest, context: { params: Promise<{ nextauth: string[] }> }) {
  const blocked = handleUnconfiguredGoogleAuth(req)
  if (blocked) return blocked
  return handler(req, context)
}
