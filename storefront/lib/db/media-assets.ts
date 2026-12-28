import crypto from "node:crypto"
import { prisma } from "@/lib/prisma"
import {
  buildCloudinaryVideoThumbnailUrl,
  deleteProductMedia,
  uploadProductMedia,
  type MediaCropRect,
  type UploadResult,
} from "@/lib/cloudinary"

export interface DeduplicatedUploadResult extends UploadResult {
  contentHash: string
  deduplicated: boolean
}

const inFlightByHash = new Map<string, Promise<DeduplicatedUploadResult>>()

export function computeSha256(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex")
}

function getCloudNameFromUrl(secureUrl: string): string {
  const m = secureUrl.match(/^https?:\/\/res\.cloudinary\.com\/([^/]+)\//i)
  return m?.[1] || process.env.CLOUDINARY_CLOUD_NAME?.trim() || ""
}

function mapAssetToUploadResult(
  asset: {
    contentHash: string
    publicId: string
    secureUrl: string
    resourceType: string
    format: string
    bytes: number
    width: number | null
    height: number | null
    duration: number | null
  },
  deduplicated: boolean
): DeduplicatedUploadResult {
  const resourceType = asset.resourceType === "video" ? "video" : "image"
  const cloudName = getCloudNameFromUrl(asset.secureUrl)
  const thumbnailUrl =
    resourceType === "video" && cloudName
      ? buildCloudinaryVideoThumbnailUrl(cloudName, asset.publicId)
      : undefined

  return {
    url: asset.secureUrl,
    secureUrl: asset.secureUrl,
    publicId: asset.publicId,
    resourceType,
    format: asset.format || "",
    width: asset.width ?? undefined,
    height: asset.height ?? undefined,
    bytes: asset.bytes,
    duration: asset.duration ?? undefined,
    thumbnailUrl,
    contentHash: asset.contentHash,
    deduplicated,
  }
}

export async function findMediaAssetByHash(
  contentHash: string
): Promise<DeduplicatedUploadResult | null> {
  const hash = contentHash.trim().toLowerCase()
  if (!/^[a-f0-9]{64}$/.test(hash)) return null

  const existing = await prisma.mediaAsset.findUnique({
    where: { contentHash: hash },
  })
  return existing ? mapAssetToUploadResult(existing, true) : null
}

export async function recordMediaAsset(input: {
  contentHash: string
  publicId: string
  secureUrl: string
  resourceType: "image" | "video"
  format?: string
  mimeType?: string
  bytes?: number
  width?: number
  height?: number
  duration?: number
}): Promise<DeduplicatedUploadResult> {
  const hash = input.contentHash.trim().toLowerCase()
  try {
    const created = await prisma.mediaAsset.create({
      data: {
        contentHash: hash,
        publicId: input.publicId,
        secureUrl: input.secureUrl,
        resourceType: input.resourceType,
        format: input.format || "",
        mimeType: input.mimeType || "",
        bytes: input.bytes ?? 0,
        width: input.width ?? null,
        height: input.height ?? null,
        duration: input.duration ?? null,
      },
    })
    return mapAssetToUploadResult(created, false)
  } catch (err: any) {
    if (err?.code === "P2002") {
      const winner = await prisma.mediaAsset.findUnique({
        where: { contentHash: hash },
      })
      if (winner) {
        if (input.publicId && winner.publicId !== input.publicId) {
          await deleteProductMedia(input.publicId, input.resourceType).catch(() => {})
        }
        return mapAssetToUploadResult(winner, true)
      }
    }
    throw err
  }
}

/**
 * Upload a media buffer to Cloudinary or reuse an existing MediaAsset matching its SHA-256 hash.
 * Coalesces simultaneous identical uploads in-process and handles cross-instance races via DB unique constraint.
 */
export async function uploadOrReuseMedia(
  buffer: Buffer,
  options: {
    productId: string
    resourceType: "image" | "video"
    fileName?: string
    mimeType?: string
    crop?: MediaCropRect
  }
): Promise<DeduplicatedUploadResult> {
  const baseHash = computeSha256(buffer)
  const contentHash =
    options.crop && options.crop.width > 0 && options.crop.height > 0
      ? crypto
          .createHash("sha256")
          .update(
            `${baseHash}:crop:${Math.round(options.crop.x)},${Math.round(options.crop.y)},${Math.round(options.crop.width)},${Math.round(options.crop.height)}`
          )
          .digest("hex")
      : baseHash

  const existing = await findMediaAssetByHash(contentHash)
  if (existing) {
    return existing
  }

  const pending = inFlightByHash.get(contentHash)
  if (pending) {
    return pending
  }

  const task = (async (): Promise<DeduplicatedUploadResult> => {
    const recheck = await findMediaAssetByHash(contentHash)
    if (recheck) return recheck

    const uploaded = await uploadProductMedia(buffer, {
      productId: options.productId,
      resourceType: options.resourceType,
      fileName: options.fileName,
      crop: options.crop,
    })

    return recordMediaAsset({
      contentHash,
      publicId: uploaded.publicId,
      secureUrl: uploaded.secureUrl,
      resourceType: uploaded.resourceType,
      format: uploaded.format,
      mimeType: options.mimeType || "",
      bytes: uploaded.bytes ?? buffer.length,
      width: uploaded.width,
      height: uploaded.height,
      duration: uploaded.duration,
    })
  })()

  inFlightByHash.set(contentHash, task)
  try {
    return await task
  } finally {
    inFlightByHash.delete(contentHash)
  }
}
