import { prisma } from "@/lib/prisma"

export const ADDRESS_TYPES = ["Home", "Office", "Other"] as const
export type AddressType = (typeof ADDRESS_TYPES)[number]

export interface CustomerAddressRecord {
  id: string
  userId: string
  label: string
  fullName: string
  phoneNumber: string
  addressLine1: string
  addressLine2: string
  city: string
  state: string
  pincode: string
  country: string
  latitude: number | null
  longitude: number | null
  isDefault: boolean
  isBilling: boolean
  updatedAt: string
}

export interface UpsertCustomerAddressInput {
  id?: string
  label: AddressType
  isBilling: boolean
  fullName: string
  phoneNumber?: string
  addressLine1: string
  addressLine2?: string
  city: string
  state: string
  pincode: string
  country?: string
  latitude?: number | null
  longitude?: number | null
  isDefault?: boolean
}

function mapAddress(row: any): CustomerAddressRecord {
  return {
    id: row.id,
    userId: row.userId,
    label: row.label,
    fullName: row.fullName,
    phoneNumber: row.phoneNumber || "",
    addressLine1: row.addressLine1,
    addressLine2: row.addressLine2 || "",
    city: row.city,
    state: row.state,
    pincode: row.pincode,
    country: row.country || "India",
    latitude: typeof row.latitude === "number" ? row.latitude : null,
    longitude: typeof row.longitude === "number" ? row.longitude : null,
    isDefault: Boolean(row.isDefault),
    isBilling: Boolean(row.isBilling),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt || ""),
  }
}

export function normalizeAddressType(raw: string): AddressType | null {
  const clean = raw.trim().toLowerCase()
  if (clean === "home") return "Home"
  if (clean === "office") return "Office"
  if (clean === "other") return "Other"
  return null
}

/**
 * Fetch all delivery and billing addresses belonging to an authenticated customer.
 */
export async function getCustomerAddresses(userId: string): Promise<{
  delivery: CustomerAddressRecord[]
  billing: CustomerAddressRecord[]
}> {
  const rows = await prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  })

  const delivery: CustomerAddressRecord[] = []
  const billing: CustomerAddressRecord[] = []
  const seenDelivery = new Set<string>()
  const seenBilling = new Set<string>()

  for (const row of rows) {
    const mapped = mapAddress(row)
    const key = mapped.label.trim().toLowerCase()
    if (mapped.isBilling) {
      if (!seenBilling.has(key)) {
        seenBilling.add(key)
        billing.push(mapped)
      }
    } else {
      if (!seenDelivery.has(key)) {
        seenDelivery.add(key)
        delivery.push(mapped)
      }
    }
  }

  return { delivery, billing }
}

/**
 * Create or update a customer's address for a specific (isBilling, label) slot.
 * Prevents duplicate records for the same customer, category, and address type.
 */
export async function upsertCustomerAddress(
  userId: string,
  input: UpsertCustomerAddressInput
): Promise<CustomerAddressRecord> {
  return prisma.$transaction(async (tx) => {
    let existing = input.id
      ? await tx.address.findFirst({ where: { id: input.id, userId } })
      : null

    if (!existing) {
      existing = await tx.address.findFirst({
        where: {
          userId,
          isBilling: input.isBilling,
          label: input.label,
        },
        orderBy: { updatedAt: "desc" },
      })
    }

    if (input.isDefault) {
      await tx.address.updateMany({
        where: { userId, isBilling: input.isBilling },
        data: { isDefault: false },
      })
    }

    const payload = {
      label: input.label,
      isBilling: input.isBilling,
      fullName: input.fullName.trim(),
      phoneNumber: (input.phoneNumber || "").trim(),
      addressLine1: input.addressLine1.trim(),
      addressLine2: (input.addressLine2 || "").trim(),
      city: input.city.trim(),
      state: input.state.trim(),
      pincode: input.pincode.trim(),
      country: (input.country || "India").trim() || "India",
      latitude:
        typeof input.latitude === "number" && Number.isFinite(input.latitude)
          ? input.latitude
          : existing?.latitude ?? null,
      longitude:
        typeof input.longitude === "number" && Number.isFinite(input.longitude)
          ? input.longitude
          : existing?.longitude ?? null,
      isDefault: Boolean(input.isDefault),
    }

    const saved = existing
      ? await tx.address.update({
          where: { id: existing.id },
          data: payload,
        })
      : await tx.address.create({
          data: {
            userId,
            ...payload,
          },
        })

    return mapAddress(saved)
  })
}

/**
 * Delete a customer's address after verifying ownership.
 */
export async function deleteCustomerAddress(userId: string, addressId: string): Promise<boolean> {
  const result = await prisma.address.deleteMany({
    where: { id: addressId, userId },
  })
  return result.count > 0
}
