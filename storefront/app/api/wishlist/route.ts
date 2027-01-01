import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { z } from "zod"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getUserByEmail } from "@/lib/sheets"

const wishlistMutationSchema = z.object({
  productId: z.string().trim().min(1, "Product ID is required."),
  action: z.enum(["add", "remove", "toggle"]).optional().default("toggle"),
})

async function resolveUserId(): Promise<string | null> {
  const session = await getServerSession(authOptions)
  if (!session?.user?.email) return null
  const user = await getUserByEmail(session.user.email).catch(() => null)
  return user?.userId || null
}

async function resolveProductByAnyId(identifier: string) {
  return prisma.product.findFirst({
    where: {
      OR: [{ productId: identifier }, { slug: identifier }],
    },
    select: { productId: true, slug: true, status: true },
  })
}

async function fetchUserWishlistPayload(userId: string) {
  const rows = await prisma.wishlistItem.findMany({
    where: { userId },
    include: {
      product: {
        select: { productId: true, slug: true, status: true },
      },
    },
    orderBy: { createdAt: "desc" },
  })

  return rows.map((r) => ({
    productId: r.productId,
    slug: r.product?.slug || "",
  }))
}

export async function GET() {
  const userId = await resolveUserId()
  if (!userId) {
    return NextResponse.json({ items: [] })
  }

  try {
    const items = await fetchUserWishlistPayload(userId)
    return NextResponse.json({ items })
  } catch (err) {
    console.error("[GET /api/wishlist] Error:", err)
    return NextResponse.json({ error: "Failed to load wishlist." }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const userId = await resolveUserId()
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = await req.json()
    const parsed = wishlistMutationSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid wishlist request." },
        { status: 400 }
      )
    }

    const product = await resolveProductByAnyId(parsed.data.productId)
    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 })
    }

    const existing = await prisma.wishlistItem.findUnique({
      where: {
        userId_productId: {
          userId,
          productId: product.productId,
        },
      },
    })

    const isAdding =
      parsed.data.action === "add" || (parsed.data.action === "toggle" && !existing)
    if (isAdding && product.status === "Inactive") {
      return NextResponse.json(
        { error: "This product is currently unavailable." },
        { status: 400 }
      )
    }

    let inWishlist = Boolean(existing)

    if (parsed.data.action === "add") {
      if (!existing) {
        await prisma.wishlistItem.upsert({
          where: { userId_productId: { userId, productId: product.productId } },
          create: { userId, productId: product.productId },
          update: {},
        })
      }
      inWishlist = true
    } else if (parsed.data.action === "remove") {
      if (existing) {
        await prisma.wishlistItem.deleteMany({
          where: { userId, productId: product.productId },
        })
      }
      inWishlist = false
    } else {
      // toggle
      if (existing) {
        await prisma.wishlistItem.deleteMany({
          where: { userId, productId: product.productId },
        })
        inWishlist = false
      } else {
        await prisma.wishlistItem.upsert({
          where: { userId_productId: { userId, productId: product.productId } },
          create: { userId, productId: product.productId },
          update: {},
        })
        inWishlist = true
      }
    }

    const items = await fetchUserWishlistPayload(userId)
    return NextResponse.json({
      success: true,
      inWishlist,
      productId: product.productId,
      slug: product.slug,
      items,
    })
  } catch (err) {
    console.error("[POST /api/wishlist] Error:", err)
    return NextResponse.json({ error: "Failed to update wishlist." }, { status: 500 })
  }
}
