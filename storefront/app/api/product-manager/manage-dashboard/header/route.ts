import { NextRequest, NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canAccessPMApiPath } from "@/lib/pm-roles"
import {
  getHeaderConfig,
  resetHeaderConfig,
  upsertHeaderConfig,
} from "@/lib/db/header-config"

const updateSchema = z
  .object({
    mediaType: z.enum(["none", "image", "gif", "video"]),
    mediaUrl: z.string().trim().max(2048).default(""),
    mediaPublicId: z.string().trim().max(512).default(""),
    mediaPosX: z.number().min(0).max(100).default(50),
    mediaPosY: z.number().min(0).max(100).default(50),
    mediaZoom: z.number().min(1).max(3).default(1),
    mediaFit: z.enum(["cover", "contain"]).default("cover"),
    textColor: z
      .string()
      .trim()
      .regex(/^#[0-9a-fA-F]{6}$/, "Invalid hex colour (expected #RRGGBB)")
      .default("#ffffff"),
  })
  .refine((d) => d.mediaType === "none" || d.mediaUrl.length > 0, {
    message: "Media URL is required when mediaType is image, gif, or video",
    path: ["mediaUrl"],
  })

async function requirePM() {
  const session = await getProductManagerSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  if (!canAccessPMApiPath(session.roles, "/api/product-manager/manage-dashboard/header")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  return null
}

export async function GET() {
  const authErr = await requirePM()
  if (authErr) return authErr

  const config = await getHeaderConfig()
  return NextResponse.json({ config })
}

export async function PUT(req: NextRequest) {
  const authErr = await requirePM()
  if (authErr) return authErr

  try {
    const body = await req.json()
    const parsed = updateSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid header configuration" },
        { status: 400 }
      )
    }

    const config = await upsertHeaderConfig(parsed.data)
    revalidatePath("/", "layout")
    return NextResponse.json({ config })
  } catch (err) {
    console.error("[Header Config PUT Error]", err)
    return NextResponse.json({ error: "Failed to save header configuration" }, { status: 500 })
  }
}

export async function DELETE() {
  const authErr = await requirePM()
  if (authErr) return authErr

  try {
    const config = await resetHeaderConfig()
    revalidatePath("/", "layout")
    return NextResponse.json({ config })
  } catch (err) {
    console.error("[Header Config DELETE Error]", err)
    return NextResponse.json({ error: "Failed to reset header configuration" }, { status: 500 })
  }
}
