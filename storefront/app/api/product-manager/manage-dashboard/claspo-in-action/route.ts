import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canAccessPMApiPath } from "@/lib/pm-roles"
import { deleteProductMedia } from "@/lib/cloudinary"
import {
  createClaspoInAction,
  deleteClaspoInAction,
  listClaspoInAction,
  setClaspoInActionStatus,
  updateClaspoInAction,
} from "@/lib/db/manage-sections"

function sanitizeText(raw: string): string {
  return raw.replace(/[\u0000-\u001F\u007F]/g, "").replace(/[<>]/g, "").trim()
}

const mediaSchema = z.object({
  title: z.string().max(100).transform(sanitizeText).refine((v) => v.length >= 1, "Title is required"),
  caption: z.string().max(200).transform(sanitizeText).optional().default(""),
  mediaType: z.enum(["image", "video"]),
  mediaUrl: z
    .string()
    .trim()
    .min(1, "Media URL is required")
    .max(700)
    .refine((v) => v.startsWith("https://") || v.startsWith("/"), "Media URL must be HTTPS or internal path"),
  mediaPublicId: z.string().trim().max(300).optional().default(""),
  posterUrl: z
    .string()
    .trim()
    .max(700)
    .refine((v) => !v || v.startsWith("https://") || v.startsWith("/"), "Poster URL must be HTTPS or internal path")
    .optional()
    .default(""),
  productHref: z
    .string()
    .trim()
    .max(300)
    .refine((v) => !v || v.startsWith("/") || v.startsWith("https://"), "Product link must start with / or https://")
    .optional()
    .default("/products"),
  displayOrder: z.coerce.number().int().min(0).max(9999).optional().default(0),
  isActive: z.boolean().optional().default(true),
})

const updateSchema = mediaSchema.extend({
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
    const items = await listClaspoInAction()
    return NextResponse.json({ success: true, items })
  } catch (err) {
    console.error("[ClaspoInAction GET Error]", err)
    return NextResponse.json({ error: "Failed to load CLASPO in Action items" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  if (!(await requirePM())) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }
  try {
    const parsed = mediaSchema.safeParse(await request.json())
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 })
    }
    const item = await createClaspoInAction(parsed.data)
    revalidatePath("/")
    return NextResponse.json({ success: true, item }, { status: 201 })
  } catch (err) {
    console.error("[ClaspoInAction POST Error]", err)
    return NextResponse.json({ error: "Failed to add media item" }, { status: 500 })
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
    const item = await updateClaspoInAction(id, data)
    if (!item) return NextResponse.json({ error: "Media item not found" }, { status: 404 })
    revalidatePath("/")
    return NextResponse.json({ success: true, item })
  } catch (err) {
    console.error("[ClaspoInAction PUT Error]", err)
    return NextResponse.json({ error: "Failed to update media item" }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  if (!(await requirePM())) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }
  try {
    const parsed = statusSchema.safeParse(await request.json())
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid status" }, { status: 400 })
    }
    const item = await setClaspoInActionStatus(parsed.data.id, parsed.data.isActive)
    if (!item) return NextResponse.json({ error: "Media item not found" }, { status: 404 })
    revalidatePath("/")
    return NextResponse.json({ success: true, item })
  } catch (err) {
    console.error("[ClaspoInAction PATCH Error]", err)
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
    if (!id) return NextResponse.json({ error: "Item ID is required" }, { status: 400 })
    const res = await deleteClaspoInAction(id)
    if (!res.deleted) return NextResponse.json({ error: "Media item not found" }, { status: 404 })
    if (res.exclusivePublicId) {
      try {
        await deleteProductMedia(res.exclusivePublicId, res.mediaType)
      } catch (e) {
        console.warn("[ClaspoInAction Cloudinary Cleanup Warning]", e)
      }
    }
    revalidatePath("/")
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[ClaspoInAction DELETE Error]", err)
    return NextResponse.json({ error: "Failed to delete media item" }, { status: 500 })
  }
}
