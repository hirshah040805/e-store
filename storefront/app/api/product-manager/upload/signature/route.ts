import { NextResponse } from "next/server"
import { z } from "zod"
import { getProductManagerSession } from "@/lib/pm-auth"
import { createCloudinaryUploadSignature, isCloudinaryConfigured } from "@/lib/cloudinary"

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"]
const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"]

const MAX_IMAGE_SIZE = 10 * 1024 * 1024 // 10MB
const MAX_VIDEO_SIZE = 100 * 1024 * 1024 // 100MB

const signatureRequestSchema = z.object({
  productId: z.string().optional().default("new_product"),
  resourceType: z.enum(["image", "video"]).default("video"),
  fileName: z.string().min(1, "File name is required"),
  fileSize: z.number().nonnegative(),
  mimeType: z.string().optional().default(""),
})

export async function POST(request: Request) {
  const session = await getProductManagerSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized access. Please sign in again." }, { status: 401 })
  }

  try {
    const body = await request.json().catch(() => null)
    const parsed = signatureRequestSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid upload signature request." },
        { status: 400 }
      )
    }

    const { productId, resourceType, fileName, fileSize, mimeType } = parsed.data
    const lowerMime = mimeType.toLowerCase()
    const ext = fileName.split(".").pop()?.toLowerCase() || ""

    if (resourceType === "image") {
      const validImage =
        ALLOWED_IMAGE_TYPES.includes(lowerMime) ||
        (!lowerMime && ["jpg", "jpeg", "png", "webp"].includes(ext))
      if (!validImage) {
        return NextResponse.json(
          { error: "Unsupported image format. Allowed formats: JPG, JPEG, PNG, WebP." },
          { status: 400 }
        )
      }
      if (fileSize > MAX_IMAGE_SIZE) {
        return NextResponse.json(
          { error: "Image size exceeds maximum limit of 10MB." },
          { status: 400 }
        )
      }
    } else {
      const validVideo =
        ALLOWED_VIDEO_TYPES.includes(lowerMime) ||
        (["mp4", "mov", "webm"].includes(ext) && (!lowerMime || lowerMime === "application/octet-stream"))
      if (!validVideo) {
        return NextResponse.json(
          { error: "Unsupported video format. Allowed formats: MP4, MOV, WebM." },
          { status: 400 }
        )
      }
      if (fileSize > MAX_VIDEO_SIZE) {
        return NextResponse.json(
          { error: "Video size exceeds maximum limit of 100MB." },
          { status: 400 }
        )
      }
    }

    if (!isCloudinaryConfigured()) {
      const isProd = process.env.NODE_ENV === "production" || process.env.VERCEL === "1"
      if (isProd) {
        console.error("[Cloudinary][Signature] Cloudinary credentials are not configured in production.")
        return NextResponse.json(
          { error: "Media storage authentication is not configured. Please contact the administrator." },
          { status: 503 }
        )
      }
      // Local development fallback
      return NextResponse.json({
        configured: false,
        maxImageSize: MAX_IMAGE_SIZE,
        maxVideoSize: MAX_VIDEO_SIZE,
      })
    }

    const signed = createCloudinaryUploadSignature({ productId, resourceType })
    return NextResponse.json({
      ...signed,
      maxImageSize: MAX_IMAGE_SIZE,
      maxVideoSize: MAX_VIDEO_SIZE,
    })
  } catch (err: any) {
    console.error("[Cloudinary][Signature] Error generating upload signature:", err?.message || err)
    return NextResponse.json(
      { error: "Failed to initialize media upload. Please try again." },
      { status: 500 }
    )
  }
}
