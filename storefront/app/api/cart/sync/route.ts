import { NextResponse } from "next/server"
import { z } from "zod"
import { getServerSession } from "next-auth/next"
import { Prisma } from "@prisma/client"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getUserByEmail, type Product } from "@/lib/sheets"
import { getProductsByIdentifiers } from "@/lib/db/catalog"
import { getEffectivePricing } from "@/lib/pricing"

const syncSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().min(1),
      productId: z.string().optional(),
      price: z.number().min(0),
      quantity: z.number().int().min(1).max(1000),
      selectedColor: z
        .object({
          id: z.string().optional(),
          name: z.string(),
          hex: z.string().optional(),
        })
        .nullable()
        .optional(),
      selectedPack: z
        .object({
          id: z.string(),
          quantity: z.number().int().min(1),
          label: z.string(),
          price: z.number().min(0).optional(),
          discountPrice: z.number().min(0).nullable().optional(),
        })
        .nullable()
        .optional(),
    })
  ),
})

function findMatchingProduct(
  products: Product[],
  item: { id: string; productId?: string }
): Product | undefined {
  if (item.productId) {
    const byPid = products.find(
      (p) => p.productId === item.productId || p.id === item.productId
    )
    if (byPid) return byPid
  }
  return products.find(
    (p) =>
      p.id === item.id ||
      p.productId === item.id ||
      p.handle === item.id ||
      p.slug === item.id
  )
}

function buildSyncedItems(
  rawItems: z.infer<typeof syncSchema>["items"],
  allProducts: Product[]
) {
  const cumulativeProductQty = new Map<string, number>()

  return rawItems.map((item) => {
    const product = findMatchingProduct(allProducts, item)

    if (!product) {
      return {
        id: item.id,
        legacyId: item.id,
        productId: item.productId || item.id,
        found: false,
        available: false,
        unavailableReason: "deleted" as const,
        priceChanged: false,
        previousPrice: item.price,
        newPrice: item.price,
        stockAdjusted: false,
        adjustedQuantity: item.quantity,
        stock: 0,
        variantKey: "",
        packKey: "",
      }
    }

    let stock = product.stock ?? (product.inStock ? 100 : 0)
    const isInactive = product.status === "Inactive"
    const isOutOfStock = !product.inStock || stock <= 0

    const productPacks = Array.isArray(product.packOptions) ? product.packOptions : []
    let resolvedPack: {
      id: string
      quantity: number
      label: string
      price: number
      discountPrice: number | null
    } | null = null
    let packUnavailable = false
    let pricingSource: { price: number; discountPrice?: number | null } = product
    let resolvedGstRate = product.gstRate ?? 0

    if (productPacks.length > 0) {
      if (item.selectedPack) {
        const matchedPack = productPacks.find(
          (p) => p.id === item.selectedPack!.id || p.quantity === item.selectedPack!.quantity
        )
        if (
          !matchedPack ||
          matchedPack.available === false ||
          (matchedPack.stock != null && matchedPack.stock <= 0)
        ) {
          packUnavailable = true
        } else {
          resolvedPack = {
            id: matchedPack.id,
            quantity: matchedPack.quantity,
            label: matchedPack.label,
            price: matchedPack.price,
            discountPrice: matchedPack.discountPrice ?? null,
          }
          pricingSource = matchedPack
          resolvedGstRate = matchedPack.gstRate ?? product.gstRate ?? 0
          if (matchedPack.stock != null) {
            stock = Math.min(stock, matchedPack.stock)
          }
        }
      } else {
        packUnavailable = true
      }
    }

    const pricing = getEffectivePricing(pricingSource)

    const productColors = Array.isArray(product.colors) ? product.colors : []
    let resolvedColor = item.selectedColor ?? null
    let colorUnavailable = false

    if (productColors.length > 0) {
      if (item.selectedColor?.name) {
        const matchedColor = productColors.find(
          (c) =>
            (item.selectedColor?.id && c.id === item.selectedColor.id) ||
            c.name.trim().toLowerCase() === item.selectedColor!.name.trim().toLowerCase()
        )
        if (
          !matchedColor ||
          matchedColor.available === false ||
          (matchedColor.stock != null && matchedColor.stock <= 0)
        ) {
          colorUnavailable = true
        } else {
          resolvedColor = {
            id: matchedColor.id,
            name: matchedColor.name,
            hex: matchedColor.hex,
          }
          if (matchedColor.stock != null) {
            stock = Math.min(stock, matchedColor.stock)
          }
        }
      } else {
        colorUnavailable = true
      }
    } else {
      resolvedColor = null
    }

    let unavailableReason: "inactive" | "out_of_stock" | "color_unavailable" | "pack_unavailable" | null = null
    if (isInactive) unavailableReason = "inactive"
    else if (isOutOfStock) unavailableReason = "out_of_stock"
    else if (packUnavailable) unavailableReason = "pack_unavailable"
    else if (colorUnavailable) unavailableReason = "color_unavailable"

    const available = !isInactive && !isOutOfStock && !colorUnavailable && !packUnavailable && pricing.sellingPrice > 0
    const priceChanged =
      Math.round(item.price * 100) !== Math.round(pricing.sellingPrice * 100)

    const resolvedPid = product.productId || product.id
    const usedQty = cumulativeProductQty.get(resolvedPid) || 0
    const effectiveMax = Math.max(0, stock - usedQty)
    const stockAdjusted = available && item.quantity > effectiveMax
    const adjustedQuantity = available ? Math.min(item.quantity, effectiveMax) : item.quantity
    if (available) {
      cumulativeProductQty.set(resolvedPid, usedQty + adjustedQuantity)
    }

    return {
      id: product.handle || product.id,
      legacyId: item.id,
      productId: resolvedPid,
      name: product.name,
      category: product.category,
      imageUrl: product.primaryImage || product.imageUrl || "",
      regularPrice: pricing.regularPrice,
      discountPrice: pricing.discountPrice,
      price: pricing.sellingPrice,
      gstRate: resolvedGstRate,
      stock,
      inStock: product.inStock && !colorUnavailable && !packUnavailable,
      status: product.status || "Active",
      selectedColor: resolvedColor,
      selectedPack: resolvedPack,
      found: true,
      available,
      unavailableReason,
      priceChanged,
      previousPrice: item.price,
      newPrice: pricing.sellingPrice,
      stockAdjusted,
      adjustedQuantity,
      variantKey: resolvedColor?.name ? resolvedColor.name.trim() : "",
      packKey: resolvedPack?.id ? resolvedPack.id.trim() : "",
    }
  })
}

export async function GET() {
  try {
    const authSession = await getServerSession(authOptions).catch(() => null)
    if (!authSession?.user?.email) {
      return NextResponse.json({ success: true, items: [] })
    }

    const dbUser = await getUserByEmail(authSession.user.email).catch(() => null)
    if (!dbUser) {
      return NextResponse.json({ success: true, items: [] })
    }

    const cart = await prisma.cart.findUnique({
      where: { userId: dbUser.userId },
      include: { items: true },
    })

    if (!cart || cart.items.length === 0) {
      return NextResponse.json({ success: true, items: [] })
    }

    const allProducts = await getProductsByIdentifiers(cart.items.map((ci) => ci.productId))
    const hydrated = buildSyncedItems(
      cart.items.map((ci) => {
        const prod = allProducts.find((p) => p.productId === ci.productId || p.id === ci.productId)
        const matchedColor =
          ci.variantId && prod && Array.isArray(prod.colors)
            ? prod.colors.find((c) => c.name.trim().toLowerCase() === ci.variantId!.trim().toLowerCase() || c.id === ci.variantId)
            : null
        const matchedPack =
          ci.packId && prod && Array.isArray(prod.packOptions)
            ? prod.packOptions.find((pk) => pk.id === ci.packId)
            : null
        return {
          id: prod?.handle || ci.productId,
          productId: ci.productId,
          price: Number(ci.unitPrice),
          quantity: ci.quantity,
          selectedColor: matchedColor ? { id: matchedColor.id, name: matchedColor.name, hex: matchedColor.hex } : null,
          selectedPack: matchedPack
            ? {
                id: matchedPack.id,
                quantity: matchedPack.quantity,
                label: matchedPack.label,
                price: matchedPack.price,
                discountPrice: matchedPack.discountPrice ?? null,
              }
            : null,
        }
      }),
      allProducts
    )

    return NextResponse.json({ success: true, items: hydrated })
  } catch (err: any) {
    console.error("Cart GET error:", err)
    return NextResponse.json({ error: "Failed to load cart" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const parsed = syncSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid cart items" },
        { status: 400 }
      )
    }

    const identifiers = parsed.data.items.flatMap((i) =>
      [i.id, i.productId].filter((v): v is string => Boolean(v && v.trim()))
    )
    const [allProducts, authSession] = await Promise.all([
      getProductsByIdentifiers(identifiers),
      getServerSession(authOptions).catch(() => null),
    ])
    const syncedItems = buildSyncedItems(parsed.data.items, allProducts)

    // Persist final consolidated quantities to PostgreSQL Cart/CartItem for authenticated user
    if (authSession?.user?.email) {
      const dbUser = await getUserByEmail(authSession.user.email).catch(() => null)
      if (dbUser) {
        const persistable = syncedItems.filter((i) => i.found && i.adjustedQuantity > 0)
        // Deduplicate by unique key (productId + variantKey + packKey)
        const deduped = new Map<string, (typeof persistable)[number]>()
        for (const item of persistable) {
          const k = `${item.productId}::${item.variantKey}::${item.packKey}`
          deduped.set(k, item)
        }

        await prisma.$transaction(async (tx) => {
          const cart = await tx.cart.upsert({
            where: { userId: dbUser.userId },
            create: { userId: dbUser.userId },
            update: {},
          })

          const upsertedRows = await Promise.all(
            Array.from(deduped.values()).map((item) =>
              tx.cartItem.upsert({
                where: {
                  cartId_productId_variantId_packId: {
                    cartId: cart.id,
                    productId: item.productId,
                    variantId: item.variantKey,
                    packId: item.packKey,
                  },
                },
                create: {
                  cartId: cart.id,
                  productId: item.productId,
                  variantId: item.variantKey,
                  packId: item.packKey,
                  quantity: item.adjustedQuantity,
                  unitPrice: new Prisma.Decimal((item.price ?? 0).toFixed(2)),
                },
                update: {
                  quantity: item.adjustedQuantity,
                  unitPrice: new Prisma.Decimal((item.price ?? 0).toFixed(2)),
                },
              })
            )
          )
          const keptIds = upsertedRows.map((r) => r.id)

          await tx.cartItem.deleteMany({
            where: {
              cartId: cart.id,
              ...(keptIds.length > 0 ? { id: { notIn: keptIds } } : {}),
            },
          })
        })
      }
    }

    const subtotal = syncedItems
      .filter((i) => i.available)
      .reduce((sum, i) => sum + (i.price ?? 0) * i.adjustedQuantity, 0)
    const shippingCharge: number | null = null
    const total = subtotal

    return NextResponse.json({
      success: true,
      items: syncedItems,
      subtotal,
      shippingCharge,
      total,
    })
  } catch (err: any) {
    console.error("Cart sync error:", err)
    return NextResponse.json(
      { error: err.message || "Failed to synchronize cart" },
      { status: 500 }
    )
  }
}
