/**
 * @file lib/cloudinary.ts
 * @description Cloudinary server-side SDK helper for CLASPO Product Management Portal.
 * 
 * Features:
 * - Direct authenticated uploads for product images and videos
 * - Organized folder structure: claspo/products/{productId}/images and .../videos
 * - Video thumbnail generation
 * - Secure deletion of old/orphaned assets
 * - Safe fallback if Cloudinary credentials are not configured or placeholder
 */

import { v2 as cloudinary } from "cloudinary"

function cleanEnv(val: string | undefined): string {
  return (val ?? "").trim().replace(/^["']|["']$/g, "").trim()
}

export function isCloudinaryConfigured(): boolean {
  const cloudName = cleanEnv(process.env.CLOUDINARY_CLOUD_NAME)
  const apiKey = cleanEnv(process.env.CLOUDINARY_API_KEY)
  const apiSecret = cleanEnv(process.env.CLOUDINARY_API_SECRET)
  return Boolean(
    cloudName &&
      apiKey &&
      apiSecret &&
      !/placeholder|your_|xxxx/i.test(cloudName) &&
      !/placeholder|your_|xxxx/i.test(apiKey) &&
      !/placeholder|your_|xxxx/i.test(apiSecret)
  )
}

const isConfigured = isCloudinaryConfigured()

if (isConfigured) {
  cloudinary.config({
    cloud_name: cleanEnv(process.env.CLOUDINARY_CLOUD_NAME),
    api_key: cleanEnv(process.env.CLOUDINARY_API_KEY),
    api_secret: cleanEnv(process.env.CLOUDINARY_API_SECRET),
    secure: true,
  })
}

export interface SignedUploadParams {
  configured: boolean
  cloudName: string
  apiKey: string
  timestamp: number
  signature: string
  folder: string
  resourceType: "image" | "video"
  uploadUrl: string
}

/**
 * Generate a short-lived server-side signature for direct browser-to-Cloudinary uploads.
 * Never exposes CLOUDINARY_API_SECRET to the client.
 */
export function createCloudinaryUploadSignature(options: {
  productId: string
  resourceType: "image" | "video"
}): SignedUploadParams {
  const cleanId = (options.productId || "temp").replace(/[^a-zA-Z0-9_-]/g, "_")
  const folder = `claspo/products/${cleanId}/${options.resourceType}s`
  const timestamp = Math.floor(Date.now() / 1000)

  if (!isCloudinaryConfigured()) {
    return {
      configured: false,
      cloudName: "",
      apiKey: "",
      timestamp,
      signature: "",
      folder,
      resourceType: options.resourceType,
      uploadUrl: "",
    }
  }

  const cloudName = cleanEnv(process.env.CLOUDINARY_CLOUD_NAME)
  const apiKey = cleanEnv(process.env.CLOUDINARY_API_KEY)
  const apiSecret = cleanEnv(process.env.CLOUDINARY_API_SECRET)

  const paramsToSign = {
    folder,
    timestamp,
    unique_filename: true,
    use_filename: true,
  }

  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret)

  return {
    configured: true,
    cloudName,
    apiKey,
    timestamp,
    signature,
    folder,
    resourceType: options.resourceType,
    uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${options.resourceType}/upload`,
  }
}

export function buildCloudinaryVideoThumbnailUrl(cloudName: string, publicId: string): string {
  if (!cloudName || !publicId) return ""
  return `https://res.cloudinary.com/${encodeURIComponent(cloudName)}/video/upload/w_640,c_scale/${publicId}.jpg`
}

export interface UploadResult {
  url: string
  secureUrl: string
  publicId: string
  resourceType: "image" | "video"
  format: string
  width?: number
  height?: number
  bytes?: number
  duration?: number
  thumbnailUrl?: string
}

export interface MediaCropRect {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Upload an image or video buffer to Cloudinary
 */
export async function uploadProductMedia(
  buffer: Buffer,
  options: {
    productId: string
    resourceType: "image" | "video"
    fileName?: string
    crop?: MediaCropRect
  }
): Promise<UploadResult> {
  const { productId, resourceType, fileName, crop } = options
  const cleanId = (productId || "temp").replace(/[^a-zA-Z0-9_-]/g, "_")
  const folder = `claspo/products/${cleanId}/${resourceType}s`

  if (!isConfigured) {
    // Graceful fallback for local development without live Cloudinary keys
    const mockId = `mock_${cleanId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    const ext = fileName ? fileName.split(".").pop() : (resourceType === "video" ? "mp4" : "jpg")
    const placeholderUrl = resourceType === "video"
      ? `https://res.cloudinary.com/demo/video/upload/sample.mp4`
      : `https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800&auto=format&fit=crop`
    const placeholderThumb = resourceType === "video"
      ? `https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=600&auto=format&fit=crop`
      : placeholderUrl

    return {
      url: placeholderUrl,
      secureUrl: placeholderUrl,
      publicId: `${folder}/${mockId}`,
      resourceType,
      format: ext || "jpg",
      width: 1200,
      height: 800,
      bytes: buffer.length,
      duration: resourceType === "video" ? 15 : undefined,
      thumbnailUrl: placeholderThumb,
    }
  }

  return new Promise((resolve, reject) => {
    const uploadOptions: Record<string, unknown> = {
      folder,
      resource_type: resourceType,
      overwrite: true,
      use_filename: true,
      unique_filename: true,
    }
    if (crop && crop.width > 0 && crop.height > 0) {
      uploadOptions.transformation = [
        {
          crop: "crop",
          x: Math.max(0, Math.round(crop.x)),
          y: Math.max(0, Math.round(crop.y)),
          width: Math.max(1, Math.round(crop.width)),
          height: Math.max(1, Math.round(crop.height)),
        },
      ]
    }
    const uploadStream = cloudinary.uploader.upload_stream(
      uploadOptions,
      (error, result) => {
        if (error || !result) {
          return reject(error || new Error("Cloudinary upload returned empty response"))
        }

        let thumbnailUrl: string | undefined = undefined
        if (resourceType === "video") {
          // Cloudinary automatic video thumbnail URL (HTTPS)
          thumbnailUrl = cloudinary.url(result.public_id, {
            resource_type: "video",
            format: "jpg",
            secure: true,
            transformation: [{ width: 640, crop: "scale" }],
          })
        }

        resolve({
          url: result.url,
          secureUrl: result.secure_url,
          publicId: result.public_id,
          resourceType,
          format: result.format,
          width: result.width,
          height: result.height,
          bytes: result.bytes,
          duration: result.duration,
          thumbnailUrl,
        })
      }
    )

    uploadStream.end(buffer)
  })
}

/**
 * Delete a media asset from Cloudinary by its public ID
 */
export async function deleteProductMedia(
  publicId: string,
  resourceType: "image" | "video" = "image"
): Promise<boolean> {
  if (!publicId) return false
  if (!isConfigured || publicId.startsWith("mock_") || publicId.includes("/mock_")) {
    return true
  }

  try {
    const res = await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType,
    })
    return res.result === "ok" || res.result === "not found"
  } catch (err) {
    console.warn(`Failed to delete Cloudinary asset ${publicId}:`, err)
    return false
  }
}
