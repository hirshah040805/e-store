import crypto from "crypto"
import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { DEFAULT_CLASPO_CATEGORIES, type Category } from "@/lib/categories"
import type {
  Product,
  ProductColorVariant,
  ProductFeatureHighlight,
  ProductHowToStep,
  ProductMediaItem,
  ProductPackOption,
  ProductReviewItem,
  ProductVideoItem,
  StockOrderLineInput,
  StockTransactionItem,
} from "./types"

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export async function getCategories(): Promise<Category[]> {
  const rows = await prisma.category.findMany({ orderBy: { displayOrder: "asc" } })
  if (rows.length === 0) return DEFAULT_CLASPO_CATEGORIES
  return rows.map((c) => ({
    id: c.categoryId,
    name: c.categoryName,
    slug: c.slug,
    description: c.description,
    imageUrl: c.imageUrl,
    badge: c.badge,
    displayOrder: c.displayOrder,
  }))
}

type FullProduct = Prisma.ProductGetPayload<{
  include: {
    images: true
    videos: true
    colors: true
    packOptions: true
    howToSteps: true
    reviews: true
  }
}>

function mapProduct(p: FullProduct): Product {
  const reviews: ProductReviewItem[] = p.reviews.map((r) => ({
    id: r.id,
    productId: r.productId,
    customerId: r.customerId ?? undefined,
    reviewerName: r.reviewerName,
    reviewerEmail: r.reviewerEmail || undefined,
    orderId: r.orderId || undefined,
    verified: r.verified,
    title: r.title,
    description: r.description,
    rating: r.rating,
    createdAt: r.createdAt.toISOString(),
  }))

  const reviewCount = reviews.length
  const averageRating =
    reviewCount > 0
      ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviewCount) * 10) / 10
      : 0

  return {
    id: p.productId,
    productId: p.productId,
    name: p.productName,
    productName: p.productName,
    slug: p.slug,
    handle: p.slug,
    sku: p.sku,
    partNumber: p.sku,
    category: p.categoryName,
    shortDescription: p.shortDescription,
    description: p.description,
    features: p.features ?? "",
    overview: p.overview ?? "",
    specifications: p.specifications ?? "",
    featureHighlights: safeJsonParse<ProductFeatureHighlight[]>(p.featuresJson, []),
    price: Number(p.price),
    discountPrice: p.discountPrice != null ? Number(p.discountPrice) : null,
    activeStock: p.activeStock,
    stock: p.stock,
    inStock: p.inStock,
    imageUrl: p.primaryImage,
    primaryImage: p.primaryImage,
    additionalImages: p.images
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((img): ProductMediaItem => ({
        id: img.id,
        url: img.url,
        publicId: img.publicId || undefined,
        width: img.width ?? undefined,
        height: img.height ?? undefined,
        isPrimary: img.isPrimary,
      })),
    primaryVideo: p.primaryVideo,
    additionalVideos: p.videos
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((vid): ProductVideoItem => ({
        id: vid.id,
        url: vid.url,
        publicId: vid.publicId || undefined,
        thumbnail: vid.thumbnail || undefined,
        duration: vid.duration ?? undefined,
        title: vid.title || undefined,
      })),
    reviews,
    howToUse: p.howToSteps
      .sort((a, b) => a.stepNumber - b.stepNumber)
      .map((s): ProductHowToStep => ({
        id: s.id,
        stepNumber: s.stepNumber,
        title: s.title || undefined,
        instruction: s.instruction,
      })),
    colors: p.colors
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c): ProductColorVariant => ({
        id: c.id,
        name: c.name,
        hex: c.hex,
        available: c.available,
        activeStock: c.activeStock,
        stock: c.stock,
      })),
    packOptions: p.packOptions
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((pk): ProductPackOption => ({
        id: pk.id,
        quantity: pk.quantity,
        label: pk.label,
        status: (pk.status === "Inactive" ? "Inactive" : "Active") as "Active" | "Inactive",
        price: Number(pk.price),
        discountPrice: pk.discountPrice != null ? Number(pk.discountPrice) : null,
        grossAmount: pk.grossAmount != null ? Number(pk.grossAmount) : null,
        discountAmount: pk.discountAmount != null ? Number(pk.discountAmount) : null,
        discountPercent: pk.discountPercent != null ? Number(pk.discountPercent) : null,
        taxableValue: pk.taxableValue != null ? Number(pk.taxableValue) : null,
        gstRate: pk.gstRate != null ? Number(pk.gstRate) : null,
        gstAmount: pk.gstAmount != null ? Number(pk.gstAmount) : null,
        cess: pk.cess != null ? Number(pk.cess) : null,
        available: pk.available,
        activeStock: pk.activeStock,
        stock: pk.stock,
        length: pk.length != null ? Number(pk.length) : null,
        width: pk.width != null ? Number(pk.width) : null,
        height: pk.height != null ? Number(pk.height) : null,
        actualWeight: pk.actualWeight != null ? Number(pk.actualWeight) : null,
        weightUnit: (pk.weightUnit as "g" | "kg" | null) ?? null,
      })),
    averageRating,
    reviewCount,
    status: p.status,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    length: p.length != null ? Number(p.length) : undefined,
    width: p.width != null ? Number(p.width) : undefined,
    height: p.height != null ? Number(p.height) : undefined,
    actualWeight: p.actualWeight != null ? Number(p.actualWeight) : undefined,
    weightUnit: p.weightUnit,
    hsn: p.hsn || undefined,
    gstRate: p.gstRate != null ? Number(p.gstRate) : undefined,
    cess: p.cess != null ? Number(p.cess) : undefined,
    grossAmount: p.grossAmount != null ? Number(p.grossAmount) : undefined,
    discountAmount: p.discountAmount != null ? Number(p.discountAmount) : undefined,
    taxableValue: p.taxableValue != null ? Number(p.taxableValue) : undefined,
    gstAmount: p.gstAmount != null ? Number(p.gstAmount) : undefined,
    editorialBanner: (() => {
      if (!p.bannerJson) return null
      try { return JSON.parse(p.bannerJson) } catch { return null }
    })(),
    deepDive: (() => {
      if (!p.deepDiveJson) return null
      try { return JSON.parse(p.deepDiveJson) } catch { return null }
    })(),
    socialReels: (() => {
      if (!p.socialReelsJson) return undefined
      try { const parsed = JSON.parse(p.socialReelsJson); return Array.isArray(parsed) ? parsed : undefined } catch { return undefined }
    })(),
    relatedProductIds: (() => {
      if (!p.relatedProductIdsJson) return undefined
      try { const parsed = JSON.parse(p.relatedProductIdsJson); return Array.isArray(parsed) ? parsed : undefined } catch { return undefined }
    })(),
  }
}

const PRODUCT_INCLUDE = {
  images: true,
  videos: true,
  colors: true,
  packOptions: true,
  howToSteps: true,
  reviews: true,
} as const

export async function getProducts(includeInactive = false): Promise<Product[]> {
  const rows = await prisma.product.findMany({
    where: includeInactive ? undefined : { status: "Active" },
    include: PRODUCT_INCLUDE,
    orderBy: { createdAt: "desc" },
  })
  return rows.map(mapProduct)
}

/**
 * Lightweight targeted lookup for cart sync & shipping calculation.
 * Queries only the requested products without joining reviews/videos/howToSteps.
 */
export async function getProductsByIdentifiers(identifiers: string[]): Promise<Product[]> {
  const unique = Array.from(new Set(identifiers.map((s) => s.trim()).filter(Boolean)))
  if (unique.length === 0) return []

  const rows = await prisma.product.findMany({
    where: {
      OR: [
        { productId: { in: unique } },
        { slug: { in: unique } },
      ],
    },
    include: {
      colors: true,
      packOptions: true,
    },
  })

  return rows.map((row) =>
    mapProduct({
      ...row,
      images: [],
      videos: [],
      howToSteps: [],
      reviews: [],
    } as any)
  )
}

export async function getProductByHandle(handle: string): Promise<Product | null> {
  const p = await prisma.product.findUnique({
    where: { slug: handle },
    include: PRODUCT_INCLUDE,
  })
  return p ? mapProduct(p) : null
}

export async function getProductById(productId: string): Promise<Product | null> {
  const p = await prisma.product.findUnique({
    where: { productId },
    include: PRODUCT_INCLUDE,
  })
  return p ? mapProduct(p) : null
}

export async function getProductMetrics(): Promise<{
  total: number
  active: number
  inactive: number
  outOfStock: number
}> {
  const [total, active, outOfStock] = await Promise.all([
    prisma.product.count(),
    prisma.product.count({ where: { status: "Active" } }),
    prisma.product.count({ where: { status: "Active", stock: { lte: 0 } } }),
  ])
  return {
    total,
    active,
    inactive: total - active,
    outOfStock,
  }
}

export async function createProduct(product: {
  productId?: string
  productName: string
  slug?: string
  sku?: string
  category: string
  shortDescription?: string
  description?: string
  features?: string
  overview?: string
  specifications?: string
  featureHighlights?: ProductFeatureHighlight[]
  price: number
  discountPrice?: number
  stock?: number
  activeStock?: number
  primaryImage?: string
  additionalImages?: ProductMediaItem[]
  primaryVideo?: string
  additionalVideos?: ProductVideoItem[]
  reviews?: ProductReviewItem[]
  howToUse?: ProductHowToStep[]
  colors?: ProductColorVariant[]
  packOptions?: ProductPackOption[]
  status?: "Active" | "Inactive"
  length?: number
  width?: number
  height?: number
  actualWeight?: number
  weightUnit?: "g" | "kg" | string
  hsn?: string
  gstRate?: number
  cess?: number
  grossAmount?: number
  discountAmount?: number
  taxableValue?: number
  gstAmount?: number
}): Promise<Product> {
  const productId = product.productId || `prod_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`
  const baseSlug = (product.slug || product.productName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
  const slug = product.slug ? baseSlug : `${baseSlug || "product"}-${productId.slice(-6)}`
  const activeStock = product.activeStock ?? product.stock ?? 0
  const stock = product.stock ?? activeStock
  const status = product.status || "Active"

  const cat = await prisma.category.findFirst({
    where: { categoryName: { equals: product.category, mode: "insensitive" } },
  })

  const created = await prisma.product.create({
    data: {
      productId,
      productName: product.productName,
      slug,
      sku: product.sku || "",
      categoryName: product.category,
      categoryId: cat?.categoryId ?? null,
      shortDescription: product.shortDescription || "",
      description: product.description || "",
      features: product.features || "",
      overview: product.overview || "",
      specifications: product.specifications || "",
      featuresJson: JSON.stringify(product.featureHighlights || []),
      price: new Prisma.Decimal(product.price.toFixed(2)),
      discountPrice: product.discountPrice != null ? new Prisma.Decimal(product.discountPrice.toFixed(2)) : null,
      stock,
      activeStock,
      inStock: stock > 0 && status === "Active",
      primaryImage: product.primaryImage || "",
      primaryVideo: product.primaryVideo || "",
      status,
      length: product.length != null ? new Prisma.Decimal(product.length.toFixed(2)) : null,
      width: product.width != null ? new Prisma.Decimal(product.width.toFixed(2)) : null,
      height: product.height != null ? new Prisma.Decimal(product.height.toFixed(2)) : null,
      actualWeight: product.actualWeight != null ? new Prisma.Decimal(product.actualWeight.toFixed(3)) : null,
      weightUnit: product.weightUnit || "g",
      hsn: product.hsn || "",
      gstRate: product.gstRate != null ? new Prisma.Decimal(product.gstRate.toFixed(2)) : null,
      cess: product.cess != null ? new Prisma.Decimal(product.cess.toFixed(2)) : null,
      grossAmount: product.grossAmount != null ? new Prisma.Decimal(product.grossAmount.toFixed(2)) : null,
      discountAmount: product.discountAmount != null ? new Prisma.Decimal(product.discountAmount.toFixed(2)) : null,
      taxableValue: product.taxableValue != null ? new Prisma.Decimal(product.taxableValue.toFixed(2)) : null,
      gstAmount: product.gstAmount != null ? new Prisma.Decimal(product.gstAmount.toFixed(2)) : null,
      images: {
        create: (product.additionalImages || []).map((img, i) => ({
          id: img.id || `${productId}_img_${i}`,
          url: img.url,
          publicId: img.publicId || "",
          width: img.width ?? null,
          height: img.height ?? null,
          isPrimary: Boolean(img.isPrimary),
          sortOrder: i,
        })),
      },
      videos: {
        create: (product.additionalVideos || []).map((v, i) => ({
          id: v.id || `${productId}_vid_${i}`,
          url: v.url,
          publicId: v.publicId || "",
          thumbnail: v.thumbnail || "",
          duration: v.duration ?? null,
          title: v.title || "",
          sortOrder: i,
        })),
      },
      colors: {
        create: (product.colors || []).map((c, i) => ({
          id: c.id || `${productId}_col_${i}`,
          name: c.name,
          hex: c.hex,
          available: c.available,
          activeStock: c.activeStock ?? null,
          stock: c.stock ?? null,
          sortOrder: i,
        })),
      },
      packOptions: {
        create: (product.packOptions || []).map((pk, i) => ({
          id: pk.id || `${productId}_pk_${i}`,
          quantity: pk.quantity,
          label: pk.label,
          status: pk.status || "Active",
          price: new Prisma.Decimal(pk.price.toFixed(2)),
          discountPrice: pk.discountPrice != null ? new Prisma.Decimal(pk.discountPrice.toFixed(2)) : null,
          available: pk.available,
          activeStock: pk.activeStock ?? null,
          stock: pk.stock ?? null,
          sortOrder: i,
        })),
      },
      howToSteps: {
        create: (product.howToUse || []).map((s, i) => ({
          id: s.id || `${productId}_step_${i}`,
          stepNumber: s.stepNumber,
          title: s.title || "",
          instruction: s.instruction,
        })),
      },
    },
    include: PRODUCT_INCLUDE,
  })
  return mapProduct(created)
}

export async function updateProductById(
  productId: string,
  updates: Partial<Product>
): Promise<Product | null> {
  const toDecimal = (val: number | null | undefined, scale = 2) =>
    val != null && Number.isFinite(val) ? new Prisma.Decimal(val.toFixed(scale)) : null

  const uniqueId = (candidate: string | undefined, prefix: string, index: number, used: Set<string>) => {
    const base = (candidate || "").trim() || `${productId}_${prefix}_${Date.now()}_${index}`
    let id = base
    let suffix = 1
    while (used.has(id)) {
      id = `${base}_${suffix++}`
    }
    used.add(id)
    return id
  }

  try {
    const updated = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.product.findUnique({ where: { productId } })
        if (!existing) return null

        const nextStock = updates.stock ?? existing.stock
        const nextStatus = updates.status ?? existing.status

        if (updates.additionalImages) {
          await tx.productImage.deleteMany({ where: { productId } })
          if (updates.additionalImages.length > 0) {
            const usedIds = new Set<string>()
            await tx.productImage.createMany({
              data: updates.additionalImages.map((img, i) => ({
                id: uniqueId(img.id, "img", i, usedIds),
                productId,
                url: img.url,
                publicId: img.publicId || "",
                width: img.width ?? null,
                height: img.height ?? null,
                isPrimary: Boolean(img.isPrimary),
                sortOrder: i,
              })),
            })
          }
        }
        if (updates.additionalVideos) {
          await tx.productVideo.deleteMany({ where: { productId } })
          if (updates.additionalVideos.length > 0) {
            const usedIds = new Set<string>()
            await tx.productVideo.createMany({
              data: updates.additionalVideos.map((v, i) => ({
                id: uniqueId(v.id, "vid", i, usedIds),
                productId,
                url: v.url,
                publicId: v.publicId || "",
                thumbnail: v.thumbnail || "",
                duration: v.duration ?? null,
                title: v.title || "",
                sortOrder: i,
              })),
            })
          }
        }
        if (updates.colors) {
          await tx.productVariant.deleteMany({ where: { productId } })
          if (updates.colors.length > 0) {
            const usedIds = new Set<string>()
            await tx.productVariant.createMany({
              data: updates.colors.map((c, i) => ({
                id: uniqueId(c.id, "col", i, usedIds),
                productId,
                name: c.name,
                hex: c.hex,
                available: c.available,
                activeStock: c.activeStock ?? null,
                stock: c.stock ?? null,
                sortOrder: i,
              })),
            })
          }
        }
        if (updates.packOptions) {
          await tx.productPackOption.deleteMany({ where: { productId } })
          if (updates.packOptions.length > 0) {
            const usedIds = new Set<string>()
            await tx.productPackOption.createMany({
              data: updates.packOptions.map((pk, i) => ({
                id: uniqueId(pk.id, "pk", i, usedIds),
                productId,
                quantity: pk.quantity,
                label: pk.label,
                status: pk.status || "Active",
                price: new Prisma.Decimal(pk.price.toFixed(2)),
                discountPrice: toDecimal(pk.discountPrice),
                grossAmount: pk.grossAmount !== undefined ? toDecimal(pk.grossAmount) : undefined,
                discountAmount: pk.discountAmount !== undefined ? toDecimal(pk.discountAmount) : undefined,
                discountPercent: pk.discountPercent !== undefined ? toDecimal(pk.discountPercent) : undefined,
                taxableValue: pk.taxableValue !== undefined ? toDecimal(pk.taxableValue) : undefined,
                gstRate: pk.gstRate !== undefined ? toDecimal(pk.gstRate) : undefined,
                gstAmount: pk.gstAmount !== undefined ? toDecimal(pk.gstAmount) : undefined,
                cess: pk.cess !== undefined ? toDecimal(pk.cess) : undefined,
                available: pk.available,
                activeStock: pk.activeStock ?? null,
                stock: pk.stock ?? null,
                length: pk.length !== undefined ? toDecimal(pk.length) : undefined,
                width: pk.width !== undefined ? toDecimal(pk.width) : undefined,
                height: pk.height !== undefined ? toDecimal(pk.height) : undefined,
                actualWeight: pk.actualWeight !== undefined ? toDecimal(pk.actualWeight, 3) : undefined,
                weightUnit: pk.weightUnit !== undefined ? pk.weightUnit : undefined,
                sortOrder: i,
              })),
            })
          }
        }
        if (updates.howToUse) {
          await tx.productHowToStep.deleteMany({ where: { productId } })
          if (updates.howToUse.length > 0) {
            const usedIds = new Set<string>()
            await tx.productHowToStep.createMany({
              data: updates.howToUse.map((s, i) => ({
                id: uniqueId(s.id, "step", i, usedIds),
                productId,
                stepNumber: s.stepNumber,
                title: s.title || "",
                instruction: s.instruction,
              })),
            })
          }
        }
        if (updates.reviews) {
          await tx.productReview.deleteMany({ where: { productId } })
          if (updates.reviews.length > 0) {
            const usedIds = new Set<string>()
            await tx.productReview.createMany({
              data: updates.reviews.map((r, i) => {
                const parsedDate = r.createdAt ? new Date(r.createdAt) : new Date()
                return {
                  id: uniqueId(r.id, "rev", i, usedIds),
                  productId,
                  customerId: r.customerId ? r.customerId : null,
                  reviewerName: r.reviewerName,
                  reviewerEmail: r.reviewerEmail || "",
                  orderId: r.orderId || "",
                  verified: Boolean(r.verified),
                  title: r.title || "",
                  description: r.description,
                  rating: r.rating,
                  createdAt: Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate,
                }
              }),
            })
          }
        }

        let categoryIdPatch: { categoryName: string; categoryId: string | null } | undefined
        if (updates.category !== undefined) {
          const cat = await tx.category.findFirst({
            where: { categoryName: { equals: updates.category, mode: "insensitive" } },
          })
          categoryIdPatch = {
            categoryName: updates.category,
            categoryId: cat?.categoryId ?? null,
          }
        }

        const rawSlug = updates.slug !== undefined ? updates.slug.trim() : undefined
        const normalizedSlug = rawSlug
          ? rawSlug
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-|-$/g, "")
          : undefined

        return tx.product.update({
          where: { productId },
          data: {
            ...(updates.name !== undefined || updates.productName !== undefined
              ? { productName: updates.name ?? updates.productName }
              : {}),
            ...(normalizedSlug ? { slug: normalizedSlug } : {}),
            ...(categoryIdPatch ?? {}),
            ...(updates.sku !== undefined ? { sku: updates.sku } : {}),
            ...(updates.shortDescription !== undefined ? { shortDescription: updates.shortDescription } : {}),
            ...(updates.description !== undefined ? { description: updates.description } : {}),
            ...(updates.features !== undefined ? { features: updates.features } : {}),
            ...(updates.overview !== undefined ? { overview: updates.overview } : {}),
            ...(updates.specifications !== undefined ? { specifications: updates.specifications } : {}),
            ...(updates.featureHighlights !== undefined
              ? { featuresJson: JSON.stringify(updates.featureHighlights || []) }
              : {}),
            ...(updates.price !== undefined ? { price: new Prisma.Decimal(updates.price.toFixed(2)) } : {}),
            ...(updates.discountPrice !== undefined
              ? { discountPrice: toDecimal(updates.discountPrice) }
              : {}),
            ...(updates.stock !== undefined ? { stock: updates.stock } : {}),
            ...(updates.activeStock !== undefined ? { activeStock: updates.activeStock } : {}),
            inStock: nextStock > 0 && nextStatus === "Active",
            ...(updates.imageUrl !== undefined || updates.primaryImage !== undefined
              ? { primaryImage: updates.primaryImage ?? updates.imageUrl }
              : {}),
            ...(updates.primaryVideo !== undefined ? { primaryVideo: updates.primaryVideo } : {}),
            ...(updates.status !== undefined ? { status: updates.status } : {}),
            ...(updates.editorialBanner !== undefined
              ? { bannerJson: updates.editorialBanner ? JSON.stringify(updates.editorialBanner) : "" }
              : {}),
            ...(updates.deepDive !== undefined
              ? { deepDiveJson: updates.deepDive ? JSON.stringify(updates.deepDive) : "" }
              : {}),
            ...(updates.socialReels !== undefined
              ? { socialReelsJson: Array.isArray(updates.socialReels) && updates.socialReels.length > 0 ? JSON.stringify(updates.socialReels) : "" }
              : {}),
            ...(updates.relatedProductIds !== undefined
              ? { relatedProductIdsJson: Array.isArray(updates.relatedProductIds) && updates.relatedProductIds.length > 0 ? JSON.stringify(updates.relatedProductIds) : "" }
              : {}),
            ...(updates.length !== undefined ? { length: toDecimal(updates.length) } : {}),
            ...(updates.width !== undefined ? { width: toDecimal(updates.width) } : {}),
            ...(updates.height !== undefined ? { height: toDecimal(updates.height) } : {}),
            ...(updates.actualWeight !== undefined ? { actualWeight: toDecimal(updates.actualWeight, 3) } : {}),
            ...(updates.weightUnit !== undefined ? { weightUnit: updates.weightUnit || "g" } : {}),
            ...(updates.hsn !== undefined ? { hsn: updates.hsn } : {}),
            ...(updates.gstRate !== undefined ? { gstRate: toDecimal(updates.gstRate) } : {}),
            ...(updates.cess !== undefined ? { cess: toDecimal(updates.cess) } : {}),
            ...(updates.grossAmount !== undefined ? { grossAmount: toDecimal(updates.grossAmount) } : {}),
            ...(updates.discountAmount !== undefined ? { discountAmount: toDecimal(updates.discountAmount) } : {}),
            ...(updates.taxableValue !== undefined ? { taxableValue: toDecimal(updates.taxableValue) } : {}),
            ...(updates.gstAmount !== undefined ? { gstAmount: toDecimal(updates.gstAmount) } : {}),
            updatedAt: new Date(),
          },
          include: PRODUCT_INCLUDE,
        })
      },
      { maxWait: 10000, timeout: 25000 }
    )
    return updated ? mapProduct(updated) : null
  } catch (err) {
    console.error("updateProductById error:", {
      productId,
      code: (err as { code?: string })?.code,
      message: err instanceof Error ? err.message : String(err),
    })
    throw err
  }
}

export async function deleteProductById(
  productId: string,
  hardDelete = false
): Promise<{ success: boolean; blockedReason?: string }> {
  try {
    if (!hardDelete) {
      await prisma.product.update({
        where: { productId },
        data: { status: "Inactive", inStock: false, updatedAt: new Date() },
      })
      return { success: true }
    }

    const [orderRef, returnRef, stockTxRef, procurementRef] = await Promise.all([
      prisma.order.findFirst({
        where: { itemsRaw: { contains: productId } },
        select: { orderId: true },
      }),
      prisma.returnRequest.findFirst({
        where: { productId },
        select: { returnId: true },
      }),
      prisma.stockTransaction.findFirst({
        where: { productId },
        select: { transactionId: true },
      }),
      prisma.purchaseOrder.findFirst({
        where: { productId },
        select: { poId: true },
      }),
    ])

    if (orderRef || returnRef || stockTxRef || procurementRef) {
      return {
        success: false,
        blockedReason:
          "Cannot permanently delete this product because it is linked to historical orders, return requests, stock transactions, or procurement records. Keep it Inactive to preserve order and invoice history.",
      }
    }

    await prisma.product.delete({ where: { productId } })
    return { success: true }
  } catch {
    return { success: false }
  }
}

export async function getStockTransactions(): Promise<StockTransactionItem[]> {
  const rows = await prisma.stockTransaction.findMany({ orderBy: { createdAt: "desc" } })
  return rows.map((r) => ({
    transactionId: r.transactionId,
    eventId: r.eventId,
    orderId: r.orderId,
    paymentId: r.paymentId,
    productId: r.productId,
    productName: r.productName,
    colorName: r.colorName,
    action: (r.action.toLowerCase() === "restore" ? "restore" : "deduct") as "deduct" | "restore",
    quantity: r.quantity,
    previousStock: r.previousStock,
    updatedStock: r.updatedStock,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
  }))
}

export async function deductStockForOrder(params: {
  eventId: string
  orderId?: string
  paymentId?: string
  items: StockOrderLineInput[]
}): Promise<{
  alreadyProcessed: boolean
  updatedProducts: { productId: string; handle: string; previousStock: number; updatedStock: number }[]
  transactions: StockTransactionItem[]
}> {
  const transactions: StockTransactionItem[] = []
  const updatedProducts: { productId: string; handle: string; previousStock: number; updatedStock: number }[] = []

  const existingEvent = await prisma.stockTransaction.findFirst({
    where: { eventId: params.eventId },
  })
  if (existingEvent) {
    return { alreadyProcessed: true, updatedProducts: [], transactions: [] }
  }

  await prisma.$transaction(async (tx) => {
    for (const item of params.items) {
      const productId = item.productId || item.handle || ""
      const prod = await tx.product.findFirst({
        where: { OR: [{ productId }, { slug: productId }] },
      })
      if (!prod) continue
      const prevStock = prod.stock
      const qty = Math.max(1, item.quantity * (item.packQuantity || 1))
      const nextStock = Math.max(0, prevStock - qty)
      await tx.product.update({
        where: { productId: prod.productId },
        data: { stock: nextStock, inStock: nextStock > 0 && prod.status === "Active" },
      })
      updatedProducts.push({
        productId: prod.productId,
        handle: prod.slug,
        previousStock: prevStock,
        updatedStock: nextStock,
      })
      const txId = `stx_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`
      const created = await tx.stockTransaction.create({
        data: {
          transactionId: txId,
          eventId: params.eventId,
          orderId: params.orderId || "",
          paymentId: params.paymentId || "",
          productId: prod.productId,
          productName: prod.productName,
          colorName: item.colorName || "",
          action: "deduct",
          quantity: qty,
          previousStock: prevStock,
          updatedStock: nextStock,
          status: prevStock >= qty ? "SUCCESS" : "FAILED_INSUFFICIENT_STOCK",
          createdAt: new Date(),
        },
      })
      transactions.push({
        transactionId: created.transactionId,
        eventId: created.eventId,
        orderId: created.orderId,
        paymentId: created.paymentId,
        productId: created.productId,
        productName: created.productName,
        colorName: created.colorName,
        action: "deduct",
        quantity: created.quantity,
        previousStock: created.previousStock,
        updatedStock: created.updatedStock,
        status: created.status,
        createdAt: created.createdAt.toISOString(),
      })
    }
  })
  return { alreadyProcessed: false, updatedProducts, transactions }
}

export async function restoreStockForOrder(params: {
  eventId: string
  orderId?: string
  paymentId?: string
  items?: StockOrderLineInput[]
}): Promise<{
  alreadyProcessed: boolean
  skippedNoDeduction: boolean
  updatedProducts: { productId: string; handle: string; previousStock: number; updatedStock: number }[]
  transactions: StockTransactionItem[]
}> {
  const existingEvent = await prisma.stockTransaction.findFirst({
    where: { eventId: params.eventId },
  })
  if (existingEvent) {
    return { alreadyProcessed: true, skippedNoDeduction: false, updatedProducts: [], transactions: [] }
  }

  const items = params.items || []
  if (items.length === 0) {
    return { alreadyProcessed: false, skippedNoDeduction: true, updatedProducts: [], transactions: [] }
  }

  const transactions: StockTransactionItem[] = []
  const updatedProducts: { productId: string; handle: string; previousStock: number; updatedStock: number }[] = []

  await prisma.$transaction(async (tx) => {
    for (const item of items) {
      const productId = item.productId || item.handle || ""
      const prod = await tx.product.findFirst({
        where: { OR: [{ productId }, { slug: productId }] },
      })
      if (!prod) continue
      const prevStock = prod.stock
      const qty = Math.max(1, item.quantity * (item.packQuantity || 1))
      const nextStock = prevStock + qty
      await tx.product.update({
        where: { productId: prod.productId },
        data: { stock: nextStock, inStock: nextStock > 0 && prod.status === "Active" },
      })
      updatedProducts.push({
        productId: prod.productId,
        handle: prod.slug,
        previousStock: prevStock,
        updatedStock: nextStock,
      })
      const txId = `stx_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`
      const created = await tx.stockTransaction.create({
        data: {
          transactionId: txId,
          eventId: params.eventId,
          orderId: params.orderId || "",
          paymentId: params.paymentId || "",
          productId: prod.productId,
          productName: prod.productName,
          colorName: item.colorName || "",
          action: "restore",
          quantity: qty,
          previousStock: prevStock,
          updatedStock: nextStock,
          status: "SUCCESS",
          createdAt: new Date(),
        },
      })
      transactions.push({
        transactionId: created.transactionId,
        eventId: created.eventId,
        orderId: created.orderId,
        paymentId: created.paymentId,
        productId: created.productId,
        productName: created.productName,
        colorName: created.colorName,
        action: "restore",
        quantity: created.quantity,
        previousStock: created.previousStock,
        updatedStock: created.updatedStock,
        status: created.status,
        createdAt: created.createdAt.toISOString(),
      })
    }
  })
  return { alreadyProcessed: false, skippedNoDeduction: false, updatedProducts, transactions }
}
