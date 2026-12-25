import { prisma } from "@/lib/prisma"

export interface HeroBannerData {
  id: string
  name: string
  imageUrl: string
  imagePublicId: string
  bgColor: string
  line1Text: string
  line1Color: string
  line2Text: string
  line2Color: string
  line3Text: string
  line3Color: string
  line4Text: string
  line4Color: string
  ctaText: string
  ctaTextColor: string
  ctaBgColor: string
  ctaHref: string
  position: string
  displayOrder: number
  isActive: boolean
  createdAt?: string
  updatedAt?: string
}

export type HeroBannerInput = Omit<HeroBannerData, "id" | "createdAt" | "updatedAt">

export const DEFAULT_HERO_BANNER: HeroBannerData = {
  id: "default",
  name: "Travel Edition",
  imageUrl: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798110830/claspo/banners/hero-travel-edition.jpg",
  imagePublicId: "claspo/banners/hero-travel-edition",
  bgColor: "#facbad",
  line1Text: "Travel edition",
  line1Color: "#d92e09",
  line2Text: "Pack more.",
  line2Color: "#211c1d",
  line3Text: "Travel light.",
  line3Color: "#d92e09",
  line4Text: "5 vacuum bags, a hand pump & luggage tags.",
  line4Color: "#51463f",
  ctaText: "SHOP NOW",
  ctaTextColor: "#ffffff",
  ctaBgColor: "#d40027",
  ctaHref: "/products",
  position: "hero",
  displayOrder: 0,
  isActive: true,
}

function mapBannerRow(row: {
  id: string
  name: string
  imageUrl: string
  imagePublicId: string
  bgColor: string
  line1Text: string
  line1Color: string
  line2Text: string
  line2Color: string
  line3Text: string
  line3Color: string
  line4Text: string
  line4Color: string
  ctaText: string
  ctaTextColor: string
  ctaBgColor: string
  ctaHref: string
  position: string
  displayOrder: number
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}): HeroBannerData {
  return {
    id: row.id,
    name: row.name || "Untitled Banner",
    imageUrl: row.imageUrl || DEFAULT_HERO_BANNER.imageUrl,
    imagePublicId: row.imagePublicId,
    bgColor: row.bgColor || DEFAULT_HERO_BANNER.bgColor,
    line1Text: row.line1Text,
    line1Color: row.line1Color || DEFAULT_HERO_BANNER.line1Color,
    line2Text: row.line2Text,
    line2Color: row.line2Color || DEFAULT_HERO_BANNER.line2Color,
    line3Text: row.line3Text,
    line3Color: row.line3Color || DEFAULT_HERO_BANNER.line3Color,
    line4Text: row.line4Text,
    line4Color: row.line4Color || DEFAULT_HERO_BANNER.line4Color,
    ctaText: row.ctaText || DEFAULT_HERO_BANNER.ctaText,
    ctaTextColor: row.ctaTextColor || DEFAULT_HERO_BANNER.ctaTextColor,
    ctaBgColor: row.ctaBgColor || DEFAULT_HERO_BANNER.ctaBgColor,
    ctaHref: row.ctaHref || "/products",
    position: row.position || "hero",
    displayOrder: row.displayOrder ?? 0,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function getActiveHeroBanners(position = "hero"): Promise<HeroBannerData[]> {
  try {
    const rows = await prisma.heroBannerConfig.findMany({
      where: { position, isActive: true },
      orderBy: [{ displayOrder: "asc" }, { updatedAt: "desc" }],
    })
    return rows.map(mapBannerRow)
  } catch {
    return []
  }
}

export async function getHeroBannerConfig(): Promise<HeroBannerData | null> {
  const active = await getActiveHeroBanners("hero")
  return active[0] ?? null
}

export async function listHeroBanners(): Promise<HeroBannerData[]> {
  const rows = await prisma.heroBannerConfig.findMany({
    orderBy: [{ position: "asc" }, { displayOrder: "asc" }, { updatedAt: "desc" }],
  })
  return rows.map(mapBannerRow)
}

export async function createHeroBanner(input: HeroBannerInput): Promise<HeroBannerData> {
  const saved = await prisma.heroBannerConfig.create({
    data: { ...input },
  })
  return mapBannerRow(saved)
}

export async function updateHeroBanner(
  id: string,
  input: HeroBannerInput
): Promise<HeroBannerData | null> {
  const existing = await prisma.heroBannerConfig.findUnique({ where: { id } })
  if (!existing) return null

  const saved = await prisma.heroBannerConfig.update({
    where: { id },
    data: { ...input },
  })
  return mapBannerRow(saved)
}

export async function setHeroBannerStatus(
  id: string,
  isActive: boolean
): Promise<HeroBannerData | null> {
  const existing = await prisma.heroBannerConfig.findUnique({ where: { id } })
  if (!existing) return null

  const saved = await prisma.heroBannerConfig.update({
    where: { id },
    data: { isActive },
  })
  return mapBannerRow(saved)
}

export async function deleteHeroBanner(id: string): Promise<{
  deleted: boolean
  exclusivePublicId: string | null
}> {
  const existing = await prisma.heroBannerConfig.findUnique({ where: { id } })
  if (!existing) {
    return { deleted: false, exclusivePublicId: null }
  }

  await prisma.heroBannerConfig.delete({ where: { id } })

  const publicId = existing.imagePublicId.trim()
  const imageUrl = existing.imageUrl.trim()
  if (!publicId) {
    return { deleted: true, exclusivePublicId: null }
  }

  const [bannerRefs, productRefs, imageRefs, blogRefs, couponRefs] = await Promise.all([
    prisma.heroBannerConfig.count({
      where: {
        OR: [{ imagePublicId: publicId }, ...(imageUrl ? [{ imageUrl }] : [])],
      },
    }),
    imageUrl
      ? prisma.product.count({ where: { primaryImage: imageUrl } })
      : Promise.resolve(0),
    prisma.productImage.count({
      where: {
        OR: [{ publicId }, ...(imageUrl ? [{ url: imageUrl }] : [])],
      },
    }),
    prisma.blog.count({
      where: {
        OR: [{ imagePublicId: publicId }, ...(imageUrl ? [{ imageUrl }] : [])],
      },
    }),
    prisma.coupon.count({
      where: { bannerImagePublicId: publicId },
    }),
  ])

  const isExclusive = bannerRefs + productRefs + imageRefs + blogRefs + couponRefs === 0
  return {
    deleted: true,
    exclusivePublicId: isExclusive ? publicId : null,
  }
}
