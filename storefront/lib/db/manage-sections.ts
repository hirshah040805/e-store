import { prisma } from "@/lib/prisma"

export async function isCloudinaryAssetReferenced(
  publicId: string,
  url: string
): Promise<boolean> {
  const pid = publicId.trim()
  const u = url.trim()
  if (!pid) return true

  const [banners, shopBy, inAction, products, pImages, pVideos, blogs, coupons] =
    await Promise.all([
      prisma.heroBannerConfig.count({
        where: { OR: [{ imagePublicId: pid }, ...(u ? [{ imageUrl: u }] : [])] },
      }),
      prisma.shopByProductItem.count({
        where: { OR: [{ imagePublicId: pid }, ...(u ? [{ imageUrl: u }] : [])] },
      }),
      prisma.claspoInActionItem.count({
        where: { OR: [{ mediaPublicId: pid }, ...(u ? [{ mediaUrl: u }, { posterUrl: u }] : [])] },
      }),
      u
        ? prisma.product.count({ where: { OR: [{ primaryImage: u }, { primaryVideo: u }] } })
        : Promise.resolve(0),
      prisma.productImage.count({
        where: { OR: [{ publicId: pid }, ...(u ? [{ url: u }] : [])] },
      }),
      prisma.productVideo.count({
        where: { OR: [{ publicId: pid }, ...(u ? [{ url: u }] : [])] },
      }),
      prisma.blog.count({
        where: { OR: [{ imagePublicId: pid }, ...(u ? [{ imageUrl: u }] : [])] },
      }),
      prisma.coupon.count({
        where: { bannerImagePublicId: pid },
      }),
    ])

  return banners + shopBy + inAction + products + pImages + pVideos + blogs + coupons > 0
}

/* ── 1. Shop by Products ─────────────────────────────────────────────────── */

export interface ShopByProductData {
  id: string
  label: string
  imageUrl: string
  imagePublicId: string
  href: string
  displayOrder: number
  isActive: boolean
  createdAt?: string
  updatedAt?: string
}

export type ShopByProductInput = Omit<ShopByProductData, "id" | "createdAt" | "updatedAt">

function mapShopByRow(row: {
  id: string
  label: string
  imageUrl: string
  imagePublicId: string
  href: string
  displayOrder: number
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}): ShopByProductData {
  return {
    id: row.id,
    label: row.label,
    imageUrl: row.imageUrl,
    imagePublicId: row.imagePublicId,
    href: row.href || "/products",
    displayOrder: row.displayOrder ?? 0,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function getActiveShopByProducts(): Promise<ShopByProductData[]> {
  try {
    const rows = await prisma.shopByProductItem.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { updatedAt: "desc" }],
    })
    return rows.map(mapShopByRow)
  } catch {
    return []
  }
}

export async function listShopByProducts(): Promise<ShopByProductData[]> {
  const rows = await prisma.shopByProductItem.findMany({
    orderBy: [{ displayOrder: "asc" }, { updatedAt: "desc" }],
  })
  return rows.map(mapShopByRow)
}

export async function createShopByProduct(input: ShopByProductInput): Promise<ShopByProductData> {
  const saved = await prisma.shopByProductItem.create({ data: { ...input } })
  return mapShopByRow(saved)
}

export async function updateShopByProduct(
  id: string,
  input: ShopByProductInput
): Promise<ShopByProductData | null> {
  const existing = await prisma.shopByProductItem.findUnique({ where: { id } })
  if (!existing) return null
  const saved = await prisma.shopByProductItem.update({ where: { id }, data: { ...input } })
  return mapShopByRow(saved)
}

export async function setShopByProductStatus(
  id: string,
  isActive: boolean
): Promise<ShopByProductData | null> {
  const existing = await prisma.shopByProductItem.findUnique({ where: { id } })
  if (!existing) return null
  const saved = await prisma.shopByProductItem.update({ where: { id }, data: { isActive } })
  return mapShopByRow(saved)
}

export async function deleteShopByProduct(id: string): Promise<{
  deleted: boolean
  exclusivePublicId: string | null
}> {
  const existing = await prisma.shopByProductItem.findUnique({ where: { id } })
  if (!existing) return { deleted: false, exclusivePublicId: null }
  await prisma.shopByProductItem.delete({ where: { id } })
  const pid = existing.imagePublicId.trim()
  if (!pid) return { deleted: true, exclusivePublicId: null }
  const stillUsed = await isCloudinaryAssetReferenced(pid, existing.imageUrl)
  return { deleted: true, exclusivePublicId: stillUsed ? null : pid }
}

/* ── 2. Homepage Product Cards ───────────────────────────────────────────── */

export interface HomepageProductCardData {
  id: string
  productId: string
  productName: string
  productSlug: string
  productImage: string
  productPrice: number
  productDiscountPrice: number | null
  productCategory: string
  badgeText: string
  displayOrder: number
  isActive: boolean
  createdAt?: string
  updatedAt?: string
}

export interface SelectableProductOption {
  productId: string
  productName: string
  slug: string
  primaryImage: string
  categoryName: string
  price: number
  discountPrice: number | null
  status: string
}

function mapCardRow(row: {
  id: string
  productId: string
  badgeText: string
  displayOrder: number
  isActive: boolean
  createdAt: Date
  updatedAt: Date
  product: {
    productName: string
    slug: string
    primaryImage: string
    categoryName: string
    price: unknown
    discountPrice: unknown
  }
}): HomepageProductCardData {
  return {
    id: row.id,
    productId: row.productId,
    productName: row.product.productName,
    productSlug: row.product.slug,
    productImage: row.product.primaryImage,
    productPrice: Number(row.product.price) || 0,
    productDiscountPrice: row.product.discountPrice != null ? Number(row.product.discountPrice) : null,
    productCategory: row.product.categoryName,
    badgeText: row.badgeText || "",
    displayOrder: row.displayOrder ?? 0,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function getActiveHomepageProductCards(): Promise<HomepageProductCardData[]> {
  try {
    const rows = await prisma.homepageProductCard.findMany({
      where: { isActive: true, product: { status: "Active" } },
      orderBy: [{ displayOrder: "asc" }, { updatedAt: "desc" }],
      include: {
        product: {
          select: {
            productName: true,
            slug: true,
            primaryImage: true,
            categoryName: true,
            price: true,
            discountPrice: true,
          },
        },
      },
    })
    return rows.map(mapCardRow)
  } catch {
    return []
  }
}

export async function listHomepageProductCards(): Promise<HomepageProductCardData[]> {
  const rows = await prisma.homepageProductCard.findMany({
    orderBy: [{ displayOrder: "asc" }, { updatedAt: "desc" }],
    include: {
      product: {
        select: {
          productName: true,
          slug: true,
          primaryImage: true,
          categoryName: true,
          price: true,
          discountPrice: true,
        },
      },
    },
  })
  return rows.map(mapCardRow)
}

export async function listSelectableProducts(): Promise<SelectableProductOption[]> {
  const rows = await prisma.product.findMany({
    orderBy: { productName: "asc" },
    select: {
      productId: true,
      productName: true,
      slug: true,
      primaryImage: true,
      categoryName: true,
      price: true,
      discountPrice: true,
      status: true,
    },
  })
  return rows.map((r) => ({
    productId: r.productId,
    productName: r.productName,
    slug: r.slug,
    primaryImage: r.primaryImage,
    categoryName: r.categoryName,
    price: Number(r.price) || 0,
    discountPrice: r.discountPrice != null ? Number(r.discountPrice) : null,
    status: r.status,
  }))
}

export async function createHomepageProductCard(input: {
  productId: string
  badgeText: string
  displayOrder: number
  isActive: boolean
}): Promise<HomepageProductCardData> {
  const saved = await prisma.homepageProductCard.create({
    data: { ...input },
    include: {
      product: {
        select: {
          productName: true,
          slug: true,
          primaryImage: true,
          categoryName: true,
          price: true,
          discountPrice: true,
        },
      },
    },
  })
  return mapCardRow(saved)
}

export async function updateHomepageProductCard(
  id: string,
  input: { productId: string; badgeText: string; displayOrder: number; isActive: boolean }
): Promise<HomepageProductCardData | null> {
  const existing = await prisma.homepageProductCard.findUnique({ where: { id } })
  if (!existing) return null
  const saved = await prisma.homepageProductCard.update({
    where: { id },
    data: { ...input },
    include: {
      product: {
        select: {
          productName: true,
          slug: true,
          primaryImage: true,
          categoryName: true,
          price: true,
          discountPrice: true,
        },
      },
    },
  })
  return mapCardRow(saved)
}

export async function setHomepageProductCardStatus(
  id: string,
  isActive: boolean
): Promise<HomepageProductCardData | null> {
  const existing = await prisma.homepageProductCard.findUnique({ where: { id } })
  if (!existing) return null
  const saved = await prisma.homepageProductCard.update({
    where: { id },
    data: { isActive },
    include: {
      product: {
        select: {
          productName: true,
          slug: true,
          primaryImage: true,
          categoryName: true,
          price: true,
          discountPrice: true,
        },
      },
    },
  })
  return mapCardRow(saved)
}

export async function deleteHomepageProductCard(id: string): Promise<boolean> {
  const existing = await prisma.homepageProductCard.findUnique({ where: { id } })
  if (!existing) return false
  await prisma.homepageProductCard.delete({ where: { id } })
  return true
}

export async function saveHomepageProductCardSelection(
  items: Array<{ productId: string; displayOrder: number }>
): Promise<HomepageProductCardData[]> {
  if (items.length > 6) {
    throw new Error("You can select a maximum of 6 products for the homepage.")
  }

  const uniqueIds = Array.from(new Set(items.map((i) => i.productId.trim()).filter(Boolean)))
  if (uniqueIds.length !== items.length) {
    throw new Error("Duplicate product selections are not allowed.")
  }

  const positions = items.map((i) => i.displayOrder)
  if (positions.some((pos) => !Number.isInteger(pos) || pos < 1 || pos > 6)) {
    throw new Error("Display position must be between 1 and 6.")
  }
  if (new Set(positions).size !== positions.length) {
    throw new Error("Each selected product must have a unique display position.")
  }

  await prisma.$transaction(async (tx) => {
    await tx.homepageProductCard.deleteMany({})
    if (items.length === 0) return
    await tx.homepageProductCard.createMany({
      data: items.map((item) => ({
        productId: item.productId.trim(),
        displayOrder: item.displayOrder,
        isActive: true,
      })),
    })
  })

  return listHomepageProductCards()
}

/* ── 3. CLASPO in Action ─────────────────────────────────────────────────── */

export interface ClaspoInActionData {
  id: string
  title: string
  caption: string
  mediaType: "image" | "video"
  mediaUrl: string
  mediaPublicId: string
  posterUrl: string
  productHref: string
  displayOrder: number
  isActive: boolean
  createdAt?: string
  updatedAt?: string
}

export type ClaspoInActionInput = Omit<ClaspoInActionData, "id" | "createdAt" | "updatedAt">

function mapActionRow(row: {
  id: string
  title: string
  caption: string
  mediaType: string
  mediaUrl: string
  mediaPublicId: string
  posterUrl: string
  productHref: string
  displayOrder: number
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}): ClaspoInActionData {
  return {
    id: row.id,
    title: row.title,
    caption: row.caption || "",
    mediaType: row.mediaType === "image" ? "image" : "video",
    mediaUrl: row.mediaUrl,
    mediaPublicId: row.mediaPublicId,
    posterUrl: row.posterUrl || "",
    productHref: row.productHref || "/products",
    displayOrder: row.displayOrder ?? 0,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function getActiveClaspoInAction(): Promise<ClaspoInActionData[]> {
  try {
    const rows = await prisma.claspoInActionItem.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { updatedAt: "desc" }],
    })
    return rows.map(mapActionRow)
  } catch {
    return []
  }
}

export async function listClaspoInAction(): Promise<ClaspoInActionData[]> {
  const rows = await prisma.claspoInActionItem.findMany({
    orderBy: [{ displayOrder: "asc" }, { updatedAt: "desc" }],
  })
  return rows.map(mapActionRow)
}

export async function createClaspoInAction(input: ClaspoInActionInput): Promise<ClaspoInActionData> {
  const saved = await prisma.claspoInActionItem.create({ data: { ...input } })
  return mapActionRow(saved)
}

export async function updateClaspoInAction(
  id: string,
  input: ClaspoInActionInput
): Promise<ClaspoInActionData | null> {
  const existing = await prisma.claspoInActionItem.findUnique({ where: { id } })
  if (!existing) return null
  const saved = await prisma.claspoInActionItem.update({ where: { id }, data: { ...input } })
  return mapActionRow(saved)
}

export async function setClaspoInActionStatus(
  id: string,
  isActive: boolean
): Promise<ClaspoInActionData | null> {
  const existing = await prisma.claspoInActionItem.findUnique({ where: { id } })
  if (!existing) return null
  const saved = await prisma.claspoInActionItem.update({ where: { id }, data: { isActive } })
  return mapActionRow(saved)
}

export async function deleteClaspoInAction(id: string): Promise<{
  deleted: boolean
  exclusivePublicId: string | null
  mediaType: "image" | "video"
}> {
  const existing = await prisma.claspoInActionItem.findUnique({ where: { id } })
  if (!existing) return { deleted: false, exclusivePublicId: null, mediaType: "video" }
  await prisma.claspoInActionItem.delete({ where: { id } })
  const pid = existing.mediaPublicId.trim()
  const mediaType = existing.mediaType === "image" ? "image" : "video"
  if (!pid) return { deleted: true, exclusivePublicId: null, mediaType }
  const stillUsed = await isCloudinaryAssetReferenced(pid, existing.mediaUrl)
  return { deleted: true, exclusivePublicId: stillUsed ? null : pid, mediaType }
}
