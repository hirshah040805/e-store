import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canAccessPMApiPath } from "@/lib/pm-roles"
import { deleteProductMedia } from "@/lib/cloudinary"
import { prisma } from "@/lib/prisma"
import {
  createHeroBanner,
  deleteHeroBanner,
  listHeroBanners,
  saveHeroBannerSelection,
  setHeroBannerStatus,
  updateHeroBanner,
} from "@/lib/db/hero-banner"

async function validateAndNormalizeBannerHref(rawHref: string): Promise<string | null> {
  const trimmed = rawHref.trim()
  if (trimmed === "/products") return "/products"
  if (!trimmed.startsWith("/products/")) return null

  const slugOrIdRaw = trimmed.slice("/products/".length).split(/[?#]/)[0]
  if (!slugOrIdRaw) return null

  let slugOrId = slugOrIdRaw
  try {
    slugOrId = decodeURIComponent(slugOrIdRaw)
  } catch {
    return null
  }

  const product = await prisma.product.findFirst({
    where: {
      status: "Active",
      OR: [{ slug: slugOrId }, { productId: slugOrId }],
    },
    select: { productId: true, slug: true },
  })
  if (!product) return null

  return `/products/${encodeURIComponent(product.slug || product.productId)}`
}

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
  textAlign: z.enum(["left", "right"]).optional().default("left"),
  position: z.string().trim().min(1).max(40).optional().default("hero"),
  displayOrder: z.coerce.number().int().min(0).max(9999).optional().default(0),
  isActive: z.boolean().optional().default(true),
  isPrimary: z.boolean().optional(),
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

    const normalizedHref = await validateAndNormalizeBannerHref(parsed.data.ctaHref)
    if (!normalizedHref) {
      return NextResponse.json(
        { error: "Please select Product Page or an active product from the dropdown." },
        { status: 400 }
      )
    }

    const { isPrimary, ...rest } = parsed.data
    const created = await createHeroBanner({ ...rest, ctaHref: normalizedHref }, Boolean(isPrimary))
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

    const { id, isPrimary, ...payload } = parsed.data
    const normalizedHref = await validateAndNormalizeBannerHref(payload.ctaHref)
    if (!normalizedHref) {
      return NextResponse.json(
        { error: "Please select Product Page or an active product from the dropdown." },
        { status: 400 }
      )
    }

    const updated = await updateHeroBanner(id, { ...payload, ctaHref: normalizedHref }, isPrimary)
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

const bannerBatchSelectionSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(100),
        displayOrder: z.coerce.number().int().min(1).max(6),
      })
    )
    .max(6, "You can select a maximum of 6 items for the homepage.")
    .refine((arr) => new Set(arr.map((i) => i.id)).size === arr.length, "Duplicate selections are not allowed.")
    .refine((arr) => new Set(arr.map((i) => i.displayOrder)).size === arr.length, "Each selected item must have a unique display position."),
})

export async function PATCH(request: Request) {
  if (!(await requireAuthorizedPM())) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }

  try {
    const body = await request.json()
    if (Array.isArray(body?.items)) {
      const parsed = bannerBatchSelectionSchema.safeParse(body)
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid selection" },
          { status: 400 }
        )
      }
      const banners = await saveHeroBannerSelection(parsed.data.items)
      revalidatePath("/")
      return NextResponse.json({
        success: true,
        message: "Hero banner selection saved.",
        banners,
      })
    }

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
    const msg = err instanceof Error ? err.message : ""
    if (msg.includes("maximum of 6") || msg.includes("unique display position") || msg.includes("between 1 and 6")) {
      return NextResponse.json({ error: msg }, { status: 400 })
    }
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
