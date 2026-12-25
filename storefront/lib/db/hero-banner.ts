import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import {
  getLowestAvailablePosition,
  MAX_HOMEPAGE_ITEMS,
  validateSelectionEntries,
} from "@/lib/selection-positions"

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
  textAlign: string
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
  textAlign: "left",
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
  textAlign: string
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
    textAlign: row.textAlign === "right" ? "right" : "left",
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
      take: MAX_HOMEPAGE_ITEMS,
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

function buildOrderMap(rows: Array<{ id: string; displayOrder: number }>): Record<string, number> {
  const map: Record<string, number> = {}
  for (const r of rows) map[r.id] = r.displayOrder
  return map
}

async function promoteFirstRemainingActiveHero(tx: Prisma.TransactionClient, excludeId?: string) {
  const remaining = await tx.heroBannerConfig.findMany({
    where: { isActive: true, ...(excludeId ? { id: { not: excludeId } } : {}) },
    orderBy: [{ displayOrder: "asc" }, { updatedAt: "desc" }],
    select: { id: true, displayOrder: true },
  })
  if (remaining.length > 0 && remaining[0].displayOrder !== 1) {
    await tx.heroBannerConfig.update({
      where: { id: remaining[0].id },
      data: { displayOrder: 1 },
    })
  }
}

export async function createHeroBanner(
  input: HeroBannerInput,
  isPrimary = false
): Promise<HeroBannerData> {
  const saved = await prisma.$transaction(
    async (tx) => {
      const data = { ...input }
      if (isPrimary) data.isActive = true

      if (data.isActive) {
        const activeRows = await tx.heroBannerConfig.findMany({
          where: { isActive: true },
          orderBy: [{ displayOrder: "asc" }, { updatedAt: "desc" }],
          select: { id: true, displayOrder: true },
        })
        if (activeRows.length >= MAX_HOMEPAGE_ITEMS) {
          throw new Error("You can select a maximum of 6 active items for the homepage.")
        }

        if (isPrimary) {
          const oldPrimary = activeRows.find((r) => r.displayOrder === 1)
          if (oldPrimary) {
            const map = buildOrderMap(activeRows)
            const nextPos = getLowestAvailablePosition(map)
            if (nextPos === null) {
              throw new Error("You can select a maximum of 6 active items for the homepage.")
            }
            await tx.heroBannerConfig.update({
              where: { id: oldPrimary.id },
              data: { displayOrder: nextPos },
            })
          }
          data.displayOrder = 1
        } else {
          const nextPos = getLowestAvailablePosition(buildOrderMap(activeRows))
          if (nextPos === null) {
            throw new Error("You can select a maximum of 6 active items for the homepage.")
          }
          data.displayOrder = nextPos
        }
      }

      return tx.heroBannerConfig.create({ data })
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  )
  return mapBannerRow(saved)
}

export async function updateHeroBanner(
  id: string,
  input: HeroBannerInput,
  isPrimary?: boolean
): Promise<HeroBannerData | null> {
  const saved = await prisma.$transaction(
    async (tx) => {
      const existing = await tx.heroBannerConfig.findUnique({ where: { id } })
      if (!existing) return null

      const data = { ...input }
      if (isPrimary === true) data.isActive = true

      const otherActive = await tx.heroBannerConfig.findMany({
        where: { isActive: true, id: { not: id } },
        orderBy: [{ displayOrder: "asc" }, { updatedAt: "desc" }],
        select: { id: true, displayOrder: true },
      })

      if (data.isActive) {
        if (otherActive.length >= MAX_HOMEPAGE_ITEMS) {
          throw new Error("You can select a maximum of 6 active items for the homepage.")
        }
        const wantPrimary = isPrimary !== undefined ? isPrimary : existing.displayOrder === 1

        if (wantPrimary) {
          const oldPrimary = otherActive.find((r) => r.displayOrder === 1)
          if (oldPrimary) {
            const map = buildOrderMap(otherActive)
            map[id] = 1
            const nextPos = getLowestAvailablePosition(map)
            if (nextPos === null) {
              throw new Error("You can select a maximum of 6 active items for the homepage.")
            }
            await tx.heroBannerConfig.update({
              where: { id: oldPrimary.id },
              data: { displayOrder: nextPos },
            })
          }
          data.displayOrder = 1
        } else if (existing.isActive && existing.displayOrder === 1) {
          if (otherActive.length > 0) {
            const promotedId = otherActive[0].id
            await tx.heroBannerConfig.update({
              where: { id: promotedId },
              data: { displayOrder: 1 },
            })
            const updatedMap = buildOrderMap(
              otherActive.map((r) => (r.id === promotedId ? { ...r, displayOrder: 1 } : r))
            )
            const nextPos = getLowestAvailablePosition(updatedMap)
            data.displayOrder = nextPos ?? 2
          } else {
            data.displayOrder = 1
          }
        } else if (!existing.isActive) {
          const nextPos = getLowestAvailablePosition(buildOrderMap(otherActive))
          if (nextPos === null) {
            throw new Error("You can select a maximum of 6 active items for the homepage.")
          }
          data.displayOrder = nextPos
        } else {
          data.displayOrder = existing.displayOrder
        }
      } else if (existing.isActive && existing.displayOrder === 1) {
        await promoteFirstRemainingActiveHero(tx, id)
      }

      return tx.heroBannerConfig.update({
        where: { id },
        data,
      })
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  )
  return saved ? mapBannerRow(saved) : null
}

export async function setHeroBannerStatus(
  id: string,
  isActive: boolean
): Promise<HeroBannerData | null> {
  const saved = await prisma.$transaction(
    async (tx) => {
      const existing = await tx.heroBannerConfig.findUnique({ where: { id } })
      if (!existing) return null

      let displayOrder = existing.displayOrder
      if (isActive) {
        const otherActive = await tx.heroBannerConfig.findMany({
          where: { isActive: true, id: { not: id } },
          select: { id: true, displayOrder: true },
        })
        if (otherActive.length >= MAX_HOMEPAGE_ITEMS) {
          throw new Error("You can select a maximum of 6 active items for the homepage.")
        }
        const map = buildOrderMap(otherActive)
        const used = new Set(Object.values(map))
        if (!(displayOrder >= 1 && displayOrder <= MAX_HOMEPAGE_ITEMS && !used.has(displayOrder))) {
          const nextPos = getLowestAvailablePosition(map)
          if (nextPos === null) {
            throw new Error("You can select a maximum of 6 active items for the homepage.")
          }
          displayOrder = nextPos
        }
      } else if (existing.isActive && existing.displayOrder === 1) {
        await promoteFirstRemainingActiveHero(tx, id)
      }

      return tx.heroBannerConfig.update({
        where: { id },
        data: { isActive, displayOrder },
      })
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  )
  return saved ? mapBannerRow(saved) : null
}

export async function saveHeroBannerSelection(
  entries: Array<{ id: string; displayOrder: number }>
): Promise<HeroBannerData[]> {
  const validationError = validateSelectionEntries(entries)
  if (validationError) throw new Error(validationError)

  const normalizedEntries = [...entries].sort((a, b) => a.displayOrder - b.displayOrder)
  if (normalizedEntries.length > 0 && !normalizedEntries.some((e) => e.displayOrder === 1)) {
    normalizedEntries[0] = { ...normalizedEntries[0], displayOrder: 1 }
  }

  const selectedIds = normalizedEntries.map((e) => e.id.trim())
  await prisma.$transaction(
    async (tx) => {
      await tx.heroBannerConfig.updateMany({
        where: selectedIds.length > 0 ? { id: { notIn: selectedIds } } : {},
        data: { isActive: false },
      })
      for (const entry of normalizedEntries) {
        await tx.heroBannerConfig.update({
          where: { id: entry.id.trim() },
          data: { isActive: true, displayOrder: entry.displayOrder },
        })
      }
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  )

  return listHeroBanners()
}

export async function deleteHeroBanner(id: string): Promise<{
  deleted: boolean
  exclusivePublicId: string | null
}> {
  const existing = await prisma.$transaction(
    async (tx) => {
      const row = await tx.heroBannerConfig.findUnique({ where: { id } })
      if (!row) return null
      await tx.heroBannerConfig.delete({ where: { id } })
      if (row.isActive && row.displayOrder === 1) {
        await promoteFirstRemainingActiveHero(tx)
      }
      return row
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  )
  if (!existing) {
    return { deleted: false, exclusivePublicId: null }
  }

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
