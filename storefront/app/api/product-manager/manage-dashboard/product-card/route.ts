import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canAccessPMApiPath } from "@/lib/pm-roles"
import {
  listHomepageProductCards,
  listSelectableProducts,
  saveHomepageProductCardSelection,
} from "@/lib/db/manage-sections"

const selectionSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1, "Product ID is required"),
        displayOrder: z.coerce
          .number()
          .int("Display position must be a whole number")
          .min(1, "Display position must be between 1 and 6")
          .max(6, "Display position must be between 1 and 6"),
      })
    )
    .max(6, "You can select a maximum of 6 products for the homepage.")
    .refine(
      (arr) => new Set(arr.map((i) => i.productId)).size === arr.length,
      "Duplicate product selections are not allowed."
    )
    .refine(
      (arr) => new Set(arr.map((i) => i.displayOrder)).size === arr.length,
      "Each selected product must have a unique display position."
    ),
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
    const [cards, products] = await Promise.all([
      listHomepageProductCards(),
      listSelectableProducts(),
    ])
    return NextResponse.json({ success: true, cards, products })
  } catch (err) {
    console.error("[ProductCard GET Error]", err)
    return NextResponse.json({ error: "Failed to load product card selection" }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  if (!(await requirePM())) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }
  try {
    const body = await request.json()
    const parsed = selectionSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid selection" },
        { status: 400 }
      )
    }

    const cards = await saveHomepageProductCardSelection(parsed.data.items)
    revalidatePath("/")

    return NextResponse.json({
      success: true,
      message: "Homepage product selection saved successfully.",
      cards,
    })
  } catch (err) {
    console.error("[ProductCard PUT Error]", err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save product card selection" },
      { status: 500 }
    )
  }
}
