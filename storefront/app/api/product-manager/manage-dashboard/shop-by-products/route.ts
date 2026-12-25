import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canAccessPMApiPath } from "@/lib/pm-roles"
import { deleteProductMedia } from "@/lib/cloudinary"
import {
  createShopByProduct,
  deleteShopByProduct,
  listShopByProducts,
  saveShopByProductSelection,
  setShopByProductStatus,
  updateShopByProduct,
  validateProductRedirectHref,
} from "@/lib/db/manage-sections"

function sanitizeText(raw: string): string {
  return raw.replace(/[\u0000-\u001F\u007F]/g, "").replace(/[<>]/g, "").trim()
}

const itemSchema = z.object({
  label: z.string().max(60).transform(sanitizeText).refine((v) => v.length >= 1, "Display name is required"),
  imageUrl: z
    .string()
    .trim()
    .min(1, "Image is required")
    .max(600)
    .refine((v) => v.startsWith("https://") || v.startsWith("/"), "Image must be HTTPS or internal path"),
  imagePublicId: z.string().trim().max(300).optional().default(""),
  href: z
    .string()
    .trim()
    .min(1, "Destination URL is required")
    .max(300)
    .refine((v) => v.startsWith("/") || v.startsWith("https://"), "Destination URL must start with / or https://"),
  displayOrder: z.coerce.number().int().min(0).max(9999).optional().default(0),
  isActive: z.boolean().optional().default(true),
})

const updateSchema = itemSchema.extend({
  id: z.string().trim().min(1).max(100),
})

const statusSchema = z.object({
  id: z.string().trim().min(1).max(100),
  isActive: z.boolean(),
})

async function requirePM() {
  const session = await getProductManagerSession()
  if (!session || !canAccessPMApiPath(session.roles, "/api/product-manager/manage-dashboard")) {
    return null
  }
  return session
}

export async function GET() {
  if (!(await requirePM())) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }
  try {
    const items = await listShopByProducts()
    return NextResponse.json({ success: true, items })
  } catch (err) {
    console.error("[ShopByProducts GET Error]", err)
    return NextResponse.json({ error: "Failed to load Shop by Products entries" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  if (!(await requirePM())) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }
  try {
    const parsed = itemSchema.safeParse(await request.json())
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 })
    }
    const normalizedHref = await validateProductRedirectHref(parsed.data.href)
    if (!normalizedHref) {
      return NextResponse.json({ error: "Please select a valid product or Product Page." }, { status: 400 })
    }
    const item = await createShopByProduct({ ...parsed.data, href: normalizedHref })
    revalidatePath("/")
    return NextResponse.json({ success: true, item }, { status: 201 })
  } catch (err) {
    console.error("[ShopByProducts POST Error]", err)
    return NextResponse.json({ error: "Failed to create entry" }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  if (!(await requirePM())) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }
  try {
    const parsed = updateSchema.safeParse(await request.json())
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 })
    }
    const { id, ...data } = parsed.data
    const normalizedHref = await validateProductRedirectHref(data.href)
    if (!normalizedHref) {
      return NextResponse.json({ error: "Please select a valid product or Product Page." }, { status: 400 })
    }
    const item = await updateShopByProduct(id, { ...data, href: normalizedHref })
    if (!item) return NextResponse.json({ error: "Entry not found" }, { status: 404 })
    revalidatePath("/")
    return NextResponse.json({ success: true, item })
  } catch (err) {
    console.error("[ShopByProducts PUT Error]", err)
    return NextResponse.json({ error: "Failed to update entry" }, { status: 500 })
  }
}

const batchSelectionSchema = z.object({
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
  if (!(await requirePM())) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }
  try {
    const body = await request.json()
    if (Array.isArray(body?.items)) {
      const parsed = batchSelectionSchema.safeParse(body)
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid selection" }, { status: 400 })
      }
      const items = await saveShopByProductSelection(parsed.data.items)
      revalidatePath("/")
      return NextResponse.json({ success: true, items })
    }

    const parsed = statusSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid status" }, { status: 400 })
    }
    const item = await setShopByProductStatus(parsed.data.id, parsed.data.isActive)
    if (!item) return NextResponse.json({ error: "Entry not found" }, { status: 404 })
    revalidatePath("/")
    return NextResponse.json({ success: true, item })
  } catch (err) {
    const msg = err instanceof Error ? err.message : ""
    if (msg.includes("maximum of 6") || msg.includes("unique display position") || msg.includes("between 1 and 6")) {
      return NextResponse.json({ error: msg }, { status: 400 })
    }
    console.error("[ShopByProducts PATCH Error]", err)
    return NextResponse.json({ error: "Failed to update status" }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  if (!(await requirePM())) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }
  try {
    const url = new URL(request.url)
    const id = url.searchParams.get("id")?.trim() || ""
    if (!id) return NextResponse.json({ error: "Entry ID is required" }, { status: 400 })
    const res = await deleteShopByProduct(id)
    if (!res.deleted) return NextResponse.json({ error: "Entry not found" }, { status: 404 })
    if (res.exclusivePublicId) {
      try {
        await deleteProductMedia(res.exclusivePublicId, "image")
      } catch (e) {
        console.warn("[ShopByProducts Cloudinary Cleanup Warning]", e)
      }
    }
    revalidatePath("/")
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[ShopByProducts DELETE Error]", err)
    return NextResponse.json({ error: "Failed to delete entry" }, { status: 500 })
  }
}
