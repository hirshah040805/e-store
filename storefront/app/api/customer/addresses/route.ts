import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { getUserByEmail } from "@/lib/sheets"
import {
  ADDRESS_TYPES,
  deleteCustomerAddress,
  getCustomerAddresses,
  upsertCustomerAddress,
} from "@/lib/db/addresses"
import { validateIndianPhoneNumber } from "@/lib/sanitize"
import { z } from "zod"

const addressSchema = z.object({
  id: z.string().trim().optional(),
  label: z.enum(ADDRESS_TYPES),
  isBilling: z.boolean(),
  fullName: z.string().trim().min(1, "Full name is required.").max(100, "Full name is too long."),
  phoneNumber: z
    .string()
    .optional()
    .default("")
    .transform((val, ctx) => {
      if (!val.trim()) return ""
      const check = validateIndianPhoneNumber(val)
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: check.error || "Please enter a valid 10-digit Indian mobile number.",
        })
        return z.NEVER
      }
      return check.normalized
    }),
  addressLine1: z.string().trim().min(3, "Street address is required.").max(200),
  addressLine2: z.string().trim().max(200).optional().default(""),
  city: z.string().trim().min(2, "City is required.").max(100),
  state: z.string().trim().min(2, "State is required.").max(100),
  pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, "Please enter a valid 6-digit Indian PIN code."),
  country: z.string().trim().max(80).optional().default("India"),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  isDefault: z.boolean().optional().default(false),
})

async function resolveAuthenticatedUserId(): Promise<string | null> {
  const session = await getServerSession(authOptions)
  if (!session?.user?.email) return null
  const user = await getUserByEmail(session.user.email)
  return user?.userId || null
}

export async function GET() {
  const userId = await resolveAuthenticatedUserId()
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const data = await getCustomerAddresses(userId)
    return NextResponse.json(data)
  } catch (err) {
    console.error("[GET /api/customer/addresses] Error:", err)
    return NextResponse.json({ error: "Failed to load saved addresses." }, { status: 500 })
  }
}

async function handleUpsert(request: Request) {
  const userId = await resolveAuthenticatedUserId()
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = await request.json()
    const parsed = addressSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid address details." },
        { status: 400 }
      )
    }

    const address = await upsertCustomerAddress(userId, parsed.data)
    const all = await getCustomerAddresses(userId)
    return NextResponse.json({ success: true, address, ...all })
  } catch (err) {
    console.error("[UPSERT /api/customer/addresses] Error:", err)
    return NextResponse.json({ error: "Failed to save address." }, { status: 500 })
  }
}

export async function POST(request: Request) {
  return handleUpsert(request)
}

export async function PUT(request: Request) {
  return handleUpsert(request)
}

export async function DELETE(request: Request) {
  const userId = await resolveAuthenticatedUserId()
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")?.trim() || ""
    if (!id) {
      return NextResponse.json({ error: "Address ID is required." }, { status: 400 })
    }

    const deleted = await deleteCustomerAddress(userId, id)
    if (!deleted) {
      return NextResponse.json({ error: "Address not found." }, { status: 404 })
    }

    const all = await getCustomerAddresses(userId)
    return NextResponse.json({ success: true, ...all })
  } catch (err) {
    console.error("[DELETE /api/customer/addresses] Error:", err)
    return NextResponse.json({ error: "Failed to delete address." }, { status: 500 })
  }
}
