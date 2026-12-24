import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canAccessPMApiPath } from "@/lib/pm-roles"
import { deleteProductMedia } from "@/lib/cloudinary"
import {
  createHeroBanner,
  deleteHeroBanner,
  listHeroBanners,
  setHeroBannerStatus,
  updateHeroBanner,
} from "@/lib/db/hero-banner"

const HEX_COLOR_REGEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/

function sanitizeText(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/[<>]/g, "")
    .trim()
}

const bannerPayloadSchema = z.object({
  name: z
    .string()
    .max(80)
    .transform(sanitizeText)
    .refine((val) => val.length >= 1, "Banner name is required"),
  imageUrl: z
    .string()
    .trim()
    .min(1, "Hero banner image is required")
    .max(600)
    .refine(
      (val) => val.startsWith("https://") || val.startsWith("/"),
      "Banner image must be a valid HTTPS Cloudinary URL or internal path"
    ),
  imagePublicId: z.string().trim().max(300).optional().default(""),
  bgColor: z
    .string()
    .trim()
    .regex(HEX_COLOR_REGEX, "Banner background colour must be a valid HEX code (e.g. #facbad)")
    .optional()
    .default("#facbad"),
  line1Text: z.string().max(150).transform(sanitizeText),
  line1Color: z.string().trim().regex(HEX_COLOR_REGEX, "Line 1 colour must be a valid HEX code (e.g. #d92e09)"),
  line2Text: z.string().max(150).transform(sanitizeText),
  line2Color: z.string().trim().regex(HEX_COLOR_REGEX, "Line 2 colour must be a valid HEX code (e.g. #211c1d)"),
  line3Text: z.string().max(150).transform(sanitizeText),
  line3Color: z.string().trim().regex(HEX_COLOR_REGEX, "Line 3 colour must be a valid HEX code (e.g. #d92e09)"),
  line4Text: z.string().max(240).transform(sanitizeText),
  line4Color: z.string().trim().regex(HEX_COLOR_REGEX, "Line 4 colour must be a valid HEX code (e.g. #51463f)"),
  ctaText: z
    .string()
    .max(40)
    .transform(sanitizeText)
    .refine((val) => val.length >= 1, "Shop button text is required"),
  ctaTextColor: z.string().trim().regex(HEX_COLOR_REGEX, "Button text colour must be a valid HEX code"),
  ctaBgColor: z.string().trim().regex(HEX_COLOR_REGEX, "Button background colour must be a valid HEX code"),
  ctaHref: z
    .string()
    .trim()
    .min(1, "Button destination URL is required")
    .max(300)
    .refine(
      (val) => val.startsWith("/") || val.startsWith("https://"),
      "Destination URL must be an internal path (e.g. /products) or HTTPS URL"
    )
    .optional()
    .default("/products"),
  position: z.string().trim().min(1).max(40).optional().default("hero"),
  displayOrder: z.coerce.number().int().min(0).max(9999).optional().default(0),
  isActive: z.boolean().optional().default(true),
})

const bannerUpdateSchema = bannerPayloadSchema.extend({
  id: z.string().trim().min(1, "Banner ID is required").max(100),
})

const bannerStatusSchema = z.object({
  id: z.string().trim().min(1, "Banner ID is required").max(100),
  isActive: z.boolean(),
})

async function requireAuthorizedPM() {
  const session = await getProductManagerSession()
  if (!session || !canAccessPMApiPath(session.roles, "/api/product-manager/manage-dashboard")) {
    return null
  }
  return session
}

export async function GET() {
  if (!(await requireAuthorizedPM())) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }

  try {
    const banners = await listHeroBanners()
    return NextResponse.json({ success: true, banners })
  } catch (err) {
    console.error("[ManageDashboard GET Error]", err)
    return NextResponse.json({ error: "Failed to load banners" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  if (!(await requireAuthorizedPM())) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }

  try {
    const body = await request.json()
    const parsed = bannerPayloadSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid banner configuration" },
        { status: 400 }
      )
    }

    const created = await createHeroBanner(parsed.data)
    revalidatePath("/")

    return NextResponse.json(
      {
        success: true,
        message: "Banner created successfully",
        banner: created,
      },
      { status: 201 }
    )
  } catch (err) {
    console.error("[ManageDashboard POST Error]", err)
    return NextResponse.json({ error: "Failed to create banner" }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  if (!(await requireAuthorizedPM())) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }

  try {
    const body = await request.json()
    const parsed = bannerUpdateSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid banner configuration" },
        { status: 400 }
      )
    }

    const { id, ...payload } = parsed.data
    const updated = await updateHeroBanner(id, payload)
    if (!updated) {
      return NextResponse.json({ error: "Banner not found" }, { status: 404 })
    }

    revalidatePath("/")

    return NextResponse.json({
      success: true,
      message: "Banner updated successfully",
      banner: updated,
    })
  } catch (err) {
    console.error("[ManageDashboard PUT Error]", err)
    return NextResponse.json({ error: "Failed to update banner" }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  if (!(await requireAuthorizedPM())) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }

  try {
    const body = await request.json()
    const parsed = bannerStatusSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid status update" },
        { status: 400 }
      )
    }

    const updated = await setHeroBannerStatus(parsed.data.id, parsed.data.isActive)
    if (!updated) {
      return NextResponse.json({ error: "Banner not found" }, { status: 404 })
    }

    revalidatePath("/")

    return NextResponse.json({
      success: true,
      message: updated.isActive ? "Banner activated" : "Banner deactivated",
      banner: updated,
    })
  } catch (err) {
    console.error("[ManageDashboard PATCH Error]", err)
    return NextResponse.json({ error: "Failed to update banner status" }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  if (!(await requireAuthorizedPM())) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }

  try {
    const url = new URL(request.url)
    let id = url.searchParams.get("id")?.trim() || ""
    if (!id) {
      try {
        const body = await request.json()
        if (typeof body?.id === "string") id = body.id.trim()
      } catch {
        // ignore missing body when query param was omitted
      }
    }

    if (!id) {
      return NextResponse.json({ error: "Banner ID is required" }, { status: 400 })
    }

    const result = await deleteHeroBanner(id)
    if (!result.deleted) {
      return NextResponse.json({ error: "Banner not found" }, { status: 404 })
    }

    if (result.exclusivePublicId) {
      try {
        await deleteProductMedia(result.exclusivePublicId, "image")
      } catch (cleanupErr) {
        console.warn("[ManageDashboard DELETE Cloudinary Cleanup Warning]", cleanupErr)
      }
    }

    revalidatePath("/")

    return NextResponse.json({
      success: true,
      message: "Banner deleted successfully",
    })
  } catch (err) {
    console.error("[ManageDashboard DELETE Error]", err)
    return NextResponse.json({ error: "Failed to delete banner" }, { status: 500 })
  }
}
