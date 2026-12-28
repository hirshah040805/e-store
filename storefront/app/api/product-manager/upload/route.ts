import { NextResponse } from "next/server"
import { getProductManagerSession } from "@/lib/pm-auth"
import { uploadOrReuseMedia } from "@/lib/db/media-assets"

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"]
const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"]

const MAX_IMAGE_SIZE = 10 * 1024 * 1024 // 10MB
const MAX_VIDEO_SIZE = 100 * 1024 * 1024 // 100MB

export async function POST(request: Request) {
  const session = await getProductManagerSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }

  try {
    const formData = await request.formData()
    const file = formData.get("file") as File | null
    const productId = (formData.get("productId") as string) || "new_product"

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 })
    }

    const mimeType = (file.type || "").toLowerCase()
    const ext = (file.name || "").split(".").pop()?.toLowerCase() || ""
    const isImage =
      ALLOWED_IMAGE_TYPES.includes(mimeType) ||
      (!mimeType && ["jpg", "jpeg", "png", "webp", "gif"].includes(ext))
    const isVideo =
      ALLOWED_VIDEO_TYPES.includes(mimeType) ||
      (["mp4", "mov", "webm"].includes(ext) && (!mimeType || mimeType === "application/octet-stream"))

    if (!isImage && !isVideo) {
      return NextResponse.json(
        {
          error: `Unsupported file format (${file.type}). Allowed formats: JPG, JPEG, PNG, WebP, GIF for images; MP4, MOV, WebM for videos.`,
        },
        { status: 400 }
      )
    }

    const resourceType: "image" | "video" = isVideo ? "video" : "image"

    if (resourceType === "image" && file.size > MAX_IMAGE_SIZE) {
      return NextResponse.json(
        { error: "Image size exceeds maximum limit of 10MB." },
        { status: 400 }
      )
    }

    if (resourceType === "video" && file.size > MAX_VIDEO_SIZE) {
      return NextResponse.json(
        { error: "Video size exceeds maximum limit of 100MB." },
        { status: 400 }
      )
    }

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    const cx = Number(formData.get("cropX"))
    const cy = Number(formData.get("cropY"))
    const cw = Number(formData.get("cropWidth"))
    const ch = Number(formData.get("cropHeight"))
    const crop =
      resourceType === "image" &&
      Number.isFinite(cx) &&
      Number.isFinite(cy) &&
      Number.isFinite(cw) &&
      Number.isFinite(ch) &&
      cw > 0 &&
      ch > 0
        ? { x: Math.max(0, cx), y: Math.max(0, cy), width: cw, height: ch }
        : undefined

    const result = await uploadOrReuseMedia(buffer, {
      productId,
      resourceType,
      fileName: file.name,
      mimeType: mimeType || undefined,
      crop,
    })

    return NextResponse.json({
      success: true,
      deduplicated: result.deduplicated,
      media: {
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        url: result.secureUrl,
        publicId: result.publicId,
        resourceType: result.resourceType,
        format: result.format,
        width: result.width,
        height: result.height,
        bytes: result.bytes,
        duration: result.duration,
        thumbnail: result.thumbnailUrl,
        title: file.name,
        contentHash: result.contentHash,
        deduplicated: result.deduplicated,
      },
    })
  } catch (err: any) {
    console.error("Product manager upload error:", err)
    return NextResponse.json(
      { error: err.message || "Failed to upload file to media storage" },
      { status: 500 }
    )
  }
}
