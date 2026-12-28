import crypto from "node:crypto"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { z } from "zod"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getUserByEmail, logUserActivity, getUserActivities } from "@/lib/sheets"
import { claimAnonymousActivities } from "@/lib/db/users"
import { rateLimit } from "@/lib/rate-limit"

const ANON_SESSION_COOKIE = "claspo_anon_sid"

const ALLOWED_BUSINESS_ACTIVITIES = [
  "CART_ADD",
  "CART_REMOVE",
  "CART_UPDATE",
  "CART_CLEAR",
  "WISHLIST_ADD",
  "WISHLIST_REMOVE",
  "CHECKOUT_INITIATED",
  "ORDER_PLACED",
  "ORDER_CANCELLED",
  "ORDER_DELIVERED",
  "REVIEW_SUBMITTED",
  "USER_REGISTER",
  "USER_LOGIN",
  "PROFILE_UPDATE",
] as const

const logActivitySchema = z.object({
  activityType: z.enum(ALLOWED_BUSINESS_ACTIVITIES, {
    message: "Invalid activity type. Ordinary browsing activities must not be sent to the server.",
  }),
  description: z.string().trim().min(1).max(500),
  action: z.string().trim().max(40).optional(),
  productId: z.string().trim().max(100).optional(),
  productName: z.string().trim().max(200).optional(),
  variant: z.string().trim().max(160).optional(),
  quantity: z.number().int().min(1).max(999).optional(),
  orderId: z.string().trim().max(100).optional(),
  paymentRef: z.string().trim().max(100).optional(),
  idempotencyKey: z.string().trim().max(128).optional(),
})

function defaultActionForType(activityType: string): string {
  switch (activityType) {
    case "CART_ADD":
    case "WISHLIST_ADD":
      return "Added"
    case "CART_REMOVE":
    case "WISHLIST_REMOVE":
      return "Removed"
    case "CART_UPDATE":
      return "Updated"
    case "CART_CLEAR":
      return "Cleared"
    case "ORDER_PLACED":
      return "Placed"
    case "ORDER_CANCELLED":
      return "Cancelled"
    case "ORDER_DELIVERED":
      return "Delivered"
    default:
      return activityType
  }
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const user = await getUserByEmail(session.user.email.toLowerCase())
    if (!user) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 })
    }

    const cookieStore = await cookies()
    const anonSid = cookieStore.get(ANON_SESSION_COOKIE)?.value || ""
    if (anonSid) {
      await claimAnonymousActivities(anonSid, {
        userId: user.userId,
        email: user.email,
        fullName: user.fullName,
      }).catch(() => {})
    }

    const activities = await getUserActivities(user.userId)
    return NextResponse.json({ success: true, activities })
  } catch (err: any) {
    console.error("GET /api/activity error:", err)
    return NextResponse.json({ error: "Failed to retrieve user activities" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const { success, resetAt } = rateLimit(request, {
    key: "customer-business-activity",
    limit: 60,
    windowMs: 60_000,
  })
  if (!success) {
    return NextResponse.json(
      { error: "Too many activity requests" },
      { status: 429, headers: { "Retry-After": String(Math.ceil((resetAt - Date.now()) / 1000)) } }
    )
  }

  try {
    const body = await request.json().catch(() => ({}))
    const parsed = logActivitySchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid activity payload" },
        { status: 400 }
      )
    }

    const {
      activityType,
      description,
      action,
      productId,
      productName,
      variant,
      quantity,
      orderId,
      paymentRef,
      idempotencyKey,
    } = parsed.data

    const cookieStore = await cookies()
    let anonSid = cookieStore.get(ANON_SESSION_COOKIE)?.value || ""
    let issueAnonCookie = false

    const session = await getServerSession(authOptions)
    let verifiedUserId = "guest"
    let customerEmail = ""
    let customerName = ""

    if (session?.user?.email) {
      const user = await getUserByEmail(session.user.email.toLowerCase())
      verifiedUserId = user?.userId || (session.user as any)?.id || "guest"
      customerEmail = user?.email || session.user.email.toLowerCase()
      customerName = user?.fullName || session.user.name || ""

      if (anonSid && verifiedUserId !== "guest" && customerEmail) {
        await claimAnonymousActivities(anonSid, {
          userId: verifiedUserId,
          email: customerEmail,
          fullName: customerName,
        }).catch(() => {})
      }
    } else {
      if (!anonSid) {
        anonSid = `anon_${crypto.randomBytes(12).toString("hex")}`
        issueAnonCookie = true
      }
    }

    // Resolve trusted product name from DB if productId is provided
    let resolvedProductName = productName || ""
    if (productId) {
      const dbProd = await prisma.product
        .findUnique({ where: { productId }, select: { productName: true } })
        .catch(() => null)
      if (dbProd?.productName) {
        resolvedProductName = dbProd.productName
      }
    }

    let finalDescription = description
    if (productId || resolvedProductName) {
      const pLabel = resolvedProductName || productId
      if (pLabel && !finalDescription.includes(pLabel)) {
        finalDescription = `${finalDescription} (${pLabel})`
      }
    }
    if (orderId && !finalDescription.includes(orderId)) {
      finalDescription = `${finalDescription} [Order: ${orderId}]`
    }

    const record = await logUserActivity(
      verifiedUserId,
      activityType,
      finalDescription,
      idempotencyKey,
      {
        customerEmail,
        customerName,
        action: action || defaultActionForType(activityType),
        productId: productId || "",
        productName: resolvedProductName,
        variant: variant || "",
        quantity: quantity ?? 1,
        orderId: orderId || "",
        paymentRef: paymentRef || "",
        sessionId: anonSid,
      }
    )

    const res = NextResponse.json({
      success: true,
      activityId: record.activityId,
      activityType: record.activityType,
      createdAt: record.createdAt,
    })

    if (issueAnonCookie) {
      res.cookies.set(ANON_SESSION_COOKIE, anonSid, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      })
    }

    return res
  } catch (err: any) {
    console.error("POST /api/activity error:", err)
    return NextResponse.json({ error: "Failed to record business activity" }, { status: 500 })
  }
}
