import { prisma } from "@/lib/prisma"
import { deleteProductMedia } from "@/lib/cloudinary"
import { isCloudinaryAssetReferenced } from "@/lib/db/manage-sections"

export type HeaderMediaType = "none" | "image" | "gif" | "video"
export type HeaderMediaFit = "cover" | "contain"

export interface HeaderConfigData {
  id: string
  mediaType: HeaderMediaType
  mediaUrl: string
  mediaPublicId: string
  mediaPosX: number
  mediaPosY: number
  mediaZoom: number
  mediaFit: HeaderMediaFit
  textColor: string
  updatedAt?: string
}

export interface HeaderConfigInput {
  mediaType: HeaderMediaType
  mediaUrl: string
  mediaPublicId: string
  mediaPosX?: number
  mediaPosY?: number
  mediaZoom?: number
  mediaFit?: HeaderMediaFit
  textColor: string
}

export const DEFAULT_HEADER_CONFIG: HeaderConfigData = {
  id: "default",
  mediaType: "none",
  mediaUrl: "",
  mediaPublicId: "",
  mediaPosX: 50,
  mediaPosY: 50,
  mediaZoom: 1,
  mediaFit: "cover",
  textColor: "#ffffff",
}

function normalizeMediaType(val: string): HeaderMediaType {
  if (val === "image" || val === "gif" || val === "video") return val
  return "none"
}

function normalizeMediaFit(val?: string): HeaderMediaFit {
  return val === "contain" ? "contain" : "cover"
}

function clamp(val: number | undefined, min: number, max: number, fallback: number): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback
  return Math.min(max, Math.max(min, Math.round(val * 100) / 100))
}

function mapRow(row: {
  id: string
  mediaType: string
  mediaUrl: string
  mediaPublicId: string
  mediaPosX: number
  mediaPosY: number
  mediaZoom: number
  mediaFit: string
  textColor: string
  updatedAt: Date
}): HeaderConfigData {
  return {
    id: row.id,
    mediaType: normalizeMediaType(row.mediaType),
    mediaUrl: row.mediaUrl || "",
    mediaPublicId: row.mediaPublicId || "",
    mediaPosX: clamp(row.mediaPosX, 0, 100, 50),
    mediaPosY: clamp(row.mediaPosY, 0, 100, 50),
    mediaZoom: clamp(row.mediaZoom, 1, 3, 1),
    mediaFit: normalizeMediaFit(row.mediaFit),
    textColor: /^#[0-9a-fA-F]{6}$/.test(row.textColor) ? row.textColor : "#ffffff",
    updatedAt: row.updatedAt.toISOString(),
  }
}

async function cleanupUnusedMedia(
  publicId: string,
  url: string,
  mediaType: string
): Promise<void> {
  const pid = publicId.trim()
  if (!pid) return
  const stillUsed = await isCloudinaryAssetReferenced(pid, url).catch(() => true)
  if (!stillUsed) {
    const resourceType = mediaType === "video" ? "video" : "image"
    await deleteProductMedia(pid, resourceType).catch(() => {})
  }
}

export async function getHeaderConfig(): Promise<HeaderConfigData> {
  try {
    const row = await prisma.headerConfig.findUnique({ where: { id: "default" } })
    return row ? mapRow(row) : DEFAULT_HEADER_CONFIG
  } catch (err) {
    console.error("[getHeaderConfig Error]", err)
    return DEFAULT_HEADER_CONFIG
  }
}

export async function upsertHeaderConfig(
  input: HeaderConfigInput
): Promise<HeaderConfigData> {
  const prev = await prisma.headerConfig.findUnique({ where: { id: "default" } })

  const mediaType = normalizeMediaType(input.mediaType)
  const mediaUrl = mediaType === "none" ? "" : input.mediaUrl.trim()
  const mediaPublicId = mediaType === "none" ? "" : input.mediaPublicId.trim()
  const mediaPosX = mediaType === "none" ? 50 : clamp(input.mediaPosX, 0, 100, 50)
  const mediaPosY = mediaType === "none" ? 50 : clamp(input.mediaPosY, 0, 100, 50)
  const mediaZoom = mediaType === "none" ? 1 : clamp(input.mediaZoom, 1, 3, 1)
  const mediaFit = mediaType === "none" ? "cover" : normalizeMediaFit(input.mediaFit)
  const textColor = /^#[0-9a-fA-F]{6}$/.test(input.textColor) ? input.textColor : "#ffffff"

  const updated = await prisma.headerConfig.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      mediaType,
      mediaUrl,
      mediaPublicId,
      mediaPosX,
      mediaPosY,
      mediaZoom,
      mediaFit,
      textColor,
    },
    update: {
      mediaType,
      mediaUrl,
      mediaPublicId,
      mediaPosX,
      mediaPosY,
      mediaZoom,
      mediaFit,
      textColor,
    },
  })

  if (prev?.mediaPublicId && prev.mediaPublicId !== mediaPublicId) {
    await cleanupUnusedMedia(prev.mediaPublicId, prev.mediaUrl, prev.mediaType)
  }

  return mapRow(updated)
}

export async function resetHeaderConfig(): Promise<HeaderConfigData> {
  const prev = await prisma.headerConfig.findUnique({ where: { id: "default" } })

  const updated = await prisma.headerConfig.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      mediaType: "none",
      mediaUrl: "",
      mediaPublicId: "",
      mediaPosX: 50,
      mediaPosY: 50,
      mediaZoom: 1,
      mediaFit: "cover",
      textColor: "#ffffff",
    },
    update: {
      mediaType: "none",
      mediaUrl: "",
      mediaPublicId: "",
      mediaPosX: 50,
      mediaPosY: 50,
      mediaZoom: 1,
      mediaFit: "cover",
      textColor: "#ffffff",
    },
  })

  if (prev?.mediaPublicId) {
    await cleanupUnusedMedia(prev.mediaPublicId, prev.mediaUrl, prev.mediaType)
  }

  return mapRow(updated)
}
