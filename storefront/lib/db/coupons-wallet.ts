import crypto from "crypto"
import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import type {
  CouponRecord,
  CouponRecipientRecord,
  CouponRedemptionRecord,
  CustomerWalletRecord,
  WalletTransactionRecord,
  ReturnRequestRecord,
  ReturnStatus,
  ReturnRequestType,
} from "./types"

// ── Coupons ───────────────────────────────────────────────────────────────────

function mapCoupon(c: Prisma.CouponGetPayload<Record<string, never>>): CouponRecord {
  return {
    couponId: c.couponId,
    couponCode: c.couponCode,
    discountPercentage: Number(c.discountPercentage),
    validFrom: c.validFrom.toISOString(),
    validTill: c.validTill.toISOString(),
    bannerImageUrl: c.bannerImageUrl,
    bannerImagePublicId: c.bannerImagePublicId,
    isPublished: c.isPublished,
    isEnabled: c.isEnabled,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    distributionType: (c.distributionType === "Personal" ? "Personal" : "Public") as
      | "Public"
      | "Personal",
    maxRecipients: c.maxRecipients,
  }
}

export async function getAllCoupons(): Promise<CouponRecord[]> {
  const rows = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" } })
  return rows.map(mapCoupon)
}

export async function getCouponById(couponId: string): Promise<CouponRecord | null> {
  const c = await prisma.coupon.findUnique({ where: { couponId } })
  return c ? mapCoupon(c) : null
}

export async function getCouponByCode(code: string): Promise<CouponRecord | null> {
  const c = await prisma.coupon.findUnique({
    where: { couponCode: code.trim().toUpperCase() },
  })
  return c ? mapCoupon(c) : null
}

export async function createCoupon(
  input: Omit<CouponRecord, "rowIndex" | "createdAt" | "updatedAt" | "distributionType" | "maxRecipients"> & {
    distributionType?: "Public" | "Personal"
    maxRecipients?: number
  }
): Promise<CouponRecord> {
  const couponId = input.couponId || `cpn_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`
  const created = await prisma.coupon.create({
    data: {
      couponId,
      couponCode: input.couponCode.trim().toUpperCase(),
      discountPercentage: new Prisma.Decimal(input.discountPercentage.toFixed(2)),
      validFrom: new Date(input.validFrom),
      validTill: new Date(input.validTill),
      bannerImageUrl: input.bannerImageUrl || "",
      bannerImagePublicId: input.bannerImagePublicId || "",
      isPublished: input.isPublished,
      isEnabled: input.isEnabled,
      distributionType: input.distributionType || "Public",
      maxRecipients: input.maxRecipients ?? 0,
    },
  })
  return mapCoupon(created)
}

export async function updateCoupon(
  couponId: string,
  updates: Partial<CouponRecord>
): Promise<CouponRecord | null> {
  try {
    const updated = await prisma.coupon.update({
      where: { couponId },
      data: {
        ...(updates.couponCode !== undefined
          ? { couponCode: updates.couponCode.trim().toUpperCase() }
          : {}),
        ...(updates.discountPercentage !== undefined
          ? { discountPercentage: new Prisma.Decimal(updates.discountPercentage.toFixed(2)) }
          : {}),
        ...(updates.validFrom !== undefined ? { validFrom: new Date(updates.validFrom) } : {}),
        ...(updates.validTill !== undefined ? { validTill: new Date(updates.validTill) } : {}),
        ...(updates.bannerImageUrl !== undefined ? { bannerImageUrl: updates.bannerImageUrl } : {}),
        ...(updates.bannerImagePublicId !== undefined
          ? { bannerImagePublicId: updates.bannerImagePublicId }
          : {}),
        ...(updates.isPublished !== undefined ? { isPublished: updates.isPublished } : {}),
        ...(updates.isEnabled !== undefined ? { isEnabled: updates.isEnabled } : {}),
        ...(updates.distributionType !== undefined
          ? { distributionType: updates.distributionType }
          : {}),
        ...(updates.maxRecipients !== undefined ? { maxRecipients: updates.maxRecipients } : {}),
        updatedAt: new Date(),
      },
    })
    return mapCoupon(updated)
  } catch {
    return null
  }
}

export async function getCouponRedemptions(filters?: {
  couponId?: string
  customerEmail?: string
  orderId?: string
}): Promise<CouponRedemptionRecord[]> {
  const rows = await prisma.couponRedemption.findMany({
    where: {
      ...(filters?.couponId ? { couponId: filters.couponId } : {}),
      ...(filters?.customerEmail
        ? { customerEmail: filters.customerEmail.trim().toLowerCase() }
        : {}),
      ...(filters?.orderId ? { orderId: filters.orderId } : {}),
    },
    orderBy: { createdAt: "desc" },
  })
  return rows.map((r) => ({
    redemptionId: r.redemptionId,
    couponId: r.couponId,
    couponCode: r.couponCode,
    customerEmail: r.customerEmail,
    orderId: r.orderId,
    discountPercentage: Number(r.discountPercentage),
    discountAmount: Number(r.discountAmount),
    redemptionStatus: r.redemptionStatus as "Reserved" | "Used" | "Released",
    createdAt: r.createdAt.toISOString(),
    confirmedAt: r.confirmedAt ? r.confirmedAt.toISOString() : "",
  }))
}

export async function reserveCouponRedemption(params: {
  couponId: string
  couponCode: string
  customerEmail: string
  orderId: string
  discountPercentage: number
  discountAmount: number
  markUsedImmediately?: boolean
}): Promise<{ ok: true; redemptionId: string } | { ok: false; error: string }> {
  const redemptionId = `red_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`
  await prisma.couponRedemption.create({
    data: {
      redemptionId,
      couponId: params.couponId,
      couponCode: params.couponCode.trim().toUpperCase(),
      customerEmail: params.customerEmail.trim().toLowerCase(),
      orderId: params.orderId,
      discountPercentage: new Prisma.Decimal(params.discountPercentage.toFixed(2)),
      discountAmount: new Prisma.Decimal(params.discountAmount.toFixed(2)),
      redemptionStatus: params.markUsedImmediately ? "Used" : "Reserved",
      ...(params.markUsedImmediately ? { confirmedAt: new Date() } : {}),
    },
  })
  return { ok: true, redemptionId }
}

export async function confirmCouponRedemption(params: {
  orderId: string
  couponCode?: string
  couponId?: string
  customerEmail?: string
  discountPercentage?: number
  discountAmount?: number
}): Promise<void> {
  await prisma.couponRedemption.updateMany({
    where: {
      orderId: params.orderId,
      ...(params.couponCode ? { couponCode: params.couponCode.trim().toUpperCase() } : {}),
    },
    data: { redemptionStatus: "Used", confirmedAt: new Date() },
  })
}

export async function releaseCouponRedemption(params: {
  couponCode?: string
  customerEmail?: string
  orderId?: string
}): Promise<void> {
  await prisma.couponRedemption.updateMany({
    where: {
      ...(params.orderId ? { orderId: params.orderId } : {}),
      ...(params.couponCode ? { couponCode: params.couponCode.trim().toUpperCase() } : {}),
      ...(params.customerEmail ? { customerEmail: params.customerEmail.trim().toLowerCase() } : {}),
      redemptionStatus: "Reserved",
    },
    data: { redemptionStatus: "Released" },
  })
}

export async function getCouponRecipients(filters?: {
  couponId?: string
  couponCode?: string
  customerEmail?: string
}): Promise<CouponRecipientRecord[]> {
  const rows = await prisma.couponRecipient.findMany({
    where: {
      ...(filters?.couponId ? { couponId: filters.couponId } : {}),
      ...(filters?.couponCode ? { couponCode: filters.couponCode.trim().toUpperCase() } : {}),
      ...(filters?.customerEmail
        ? { customerEmail: filters.customerEmail.trim().toLowerCase() }
        : {}),
    },
    orderBy: { createdAt: "desc" },
  })
  return rows.map((r) => ({
    recipientId: r.recipientId,
    couponId: r.couponId,
    couponCode: r.couponCode,
    customerEmail: r.customerEmail,
    emailStatus: r.emailStatus as "Pending" | "Sent" | "Failed",
    sentAt: r.sentAt ? r.sentAt.toISOString() : "",
    redemptionStatus: r.redemptionStatus as "Unused" | "Redeemed",
    orderId: r.orderId,
    redeemedAt: r.redeemedAt ? r.redeemedAt.toISOString() : "",
    createdAt: r.createdAt.toISOString(),
  }))
}

export async function addCouponRecipients(params: {
  couponId: string
  couponCode: string
  emails: string[]
}): Promise<CouponRecipientRecord[]> {
  const created: CouponRecipientRecord[] = []
  for (const rawEmail of params.emails) {
    const email = rawEmail.trim().toLowerCase()
    if (!email) continue
    const existing = await prisma.couponRecipient.findFirst({
      where: { couponId: params.couponId, customerEmail: email },
    })
    if (existing) {
      continue
    }
    const r = await prisma.couponRecipient.create({
      data: {
        recipientId: `rcp_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
        couponId: params.couponId,
        couponCode: params.couponCode.trim().toUpperCase(),
        customerEmail: email,
        emailStatus: "Pending",
        redemptionStatus: "Unused",
      },
    })
    created.push({
      recipientId: r.recipientId,
      couponId: r.couponId,
      couponCode: r.couponCode,
      customerEmail: r.customerEmail,
      emailStatus: "Pending",
      sentAt: "",
      redemptionStatus: "Unused",
      orderId: "",
      redeemedAt: "",
      createdAt: r.createdAt.toISOString(),
    })
  }
  return created
}

export async function updateCouponRecipientEmailStatus(
  recipientId: string,
  emailStatus: "Pending" | "Sent" | "Failed",
  sentAt?: string
): Promise<boolean> {
  try {
    await prisma.couponRecipient.update({
      where: { recipientId },
      data: {
        emailStatus,
        ...(sentAt ? { sentAt: new Date(sentAt) } : {}),
      },
    })
    return true
  } catch {
    return false
  }
}

export async function removeCouponRecipient(
  couponId: string,
  recipientId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    await prisma.couponRecipient.delete({ where: { recipientId, couponId } })
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export async function markCouponRecipientRedeemed(params: {
  couponCode: string
  customerEmail: string
  orderId: string
}): Promise<void> {
  await prisma.couponRecipient.updateMany({
    where: {
      couponCode: params.couponCode.trim().toUpperCase(),
      customerEmail: params.customerEmail.trim().toLowerCase(),
    },
    data: {
      redemptionStatus: "Redeemed",
      orderId: params.orderId,
      redeemedAt: new Date(),
    },
  })
}

// ── Wallet & Returns ──────────────────────────────────────────────────────────

export async function getWalletTransactions(customerId?: string): Promise<WalletTransactionRecord[]> {
  const rows = await prisma.walletTransaction.findMany({
    where: customerId ? { customerId } : undefined,
    orderBy: { createdAt: "desc" },
  })
  return rows.map((r) => ({
    transactionId: r.transactionId,
    customerId: r.customerId,
    transactionType: r.transactionType as "Credit" | "Debit",
    amount: Number(r.amount),
    referenceId: r.referenceId,
    orderId: r.orderId,
    description: r.description,
    createdAt: r.createdAt.toISOString(),
  }))
}

export async function getCustomerWalletSummary(customerId: string): Promise<{
  customerId: string
  availableBalance: number
  totalCredits: number
  totalDebits: number
  transactions: WalletTransactionRecord[]
}> {
  const [walletRow, transactions] = await Promise.all([
    prisma.customerWallet.findUnique({ where: { customerId } }),
    getWalletTransactions(customerId),
  ])
  let totalCredits = 0
  let totalDebits = 0
  for (const tx of transactions) {
    if (tx.transactionType === "Credit") totalCredits += tx.amount
    else totalDebits += tx.amount
  }
  const availableBalance = walletRow
    ? Number(walletRow.availableBalance)
    : Math.max(0, Math.round((totalCredits - totalDebits) * 100) / 100)
  return {
    customerId,
    availableBalance,
    totalCredits: Math.round(totalCredits * 100) / 100,
    totalDebits: Math.round(totalDebits * 100) / 100,
    transactions,
  }
}

export async function creditCustomerWallet(params: {
  customerId: string
  amount: number
  referenceId: string
  orderId: string
  description: string
  idempotencyKey?: string
}): Promise<{
  alreadyProcessed: boolean
  transaction: WalletTransactionRecord
  availableBalance: number
}> {
  const amount = Math.max(0, Math.round(params.amount * 100) / 100)
  const txId =
    params.idempotencyKey || `wtx_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`

  const existingDup = await prisma.walletTransaction.findFirst({
    where: {
      transactionType: "Credit",
      OR: [
        ...(params.referenceId ? [{ referenceId: params.referenceId }] : []),
        { transactionId: txId },
      ],
    },
  })
  if (existingDup) {
    const w = await prisma.customerWallet.findUnique({ where: { customerId: params.customerId } })
    return {
      alreadyProcessed: true,
      availableBalance: w ? Number(w.availableBalance) : 0,
      transaction: {
        transactionId: existingDup.transactionId,
        customerId: existingDup.customerId,
        transactionType: "Credit",
        amount: Number(existingDup.amount),
        referenceId: existingDup.referenceId,
        orderId: existingDup.orderId,
        description: existingDup.description,
        createdAt: existingDup.createdAt.toISOString(),
      },
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.customerWallet.findUnique({
      where: { customerId: params.customerId },
    })
    const prev = existing ? Number(existing.availableBalance) : 0
    const next = Math.round((prev + amount) * 100) / 100

    await tx.customerWallet.upsert({
      where: { customerId: params.customerId },
      create: {
        customerId: params.customerId,
        availableBalance: new Prisma.Decimal(next.toFixed(2)),
      },
      update: { availableBalance: new Prisma.Decimal(next.toFixed(2)) },
    })

    const created = await tx.walletTransaction.create({
      data: {
        transactionId: txId,
        customerId: params.customerId,
        transactionType: "Credit",
        amount: new Prisma.Decimal(amount.toFixed(2)),
        referenceId: params.referenceId,
        orderId: params.orderId,
        description: params.description,
      },
    })

    return { newBalance: next, created }
  })

  return {
    alreadyProcessed: false,
    availableBalance: result.newBalance,
    transaction: {
      transactionId: result.created.transactionId,
      customerId: result.created.customerId,
      transactionType: "Credit",
      amount: Number(result.created.amount),
      referenceId: result.created.referenceId,
      orderId: result.created.orderId,
      description: result.created.description,
      createdAt: result.created.createdAt.toISOString(),
    },
  }
}

export async function debitCustomerWallet(params: {
  customerId: string
  amount: number
  referenceId: string
  orderId: string
  description: string
  idempotencyKey?: string
}): Promise<{
  alreadyProcessed: boolean
  transaction: WalletTransactionRecord
  availableBalance: number
}> {
  const amount = Math.max(0, Math.round(params.amount * 100) / 100)
  const txId =
    params.idempotencyKey || `wtx_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.customerWallet.findUnique({
      where: { customerId: params.customerId },
    })
    const prev = existing ? Number(existing.availableBalance) : 0
    if (prev < amount) {
      throw new Error(`Insufficient wallet balance (available: ₹${prev}, requested: ₹${amount})`)
    }
    const next = Math.round((prev - amount) * 100) / 100

    await tx.customerWallet.update({
      where: { customerId: params.customerId },
      data: { availableBalance: new Prisma.Decimal(next.toFixed(2)) },
    })

    const created = await tx.walletTransaction.create({
      data: {
        transactionId: txId,
        customerId: params.customerId,
        transactionType: "Debit",
        amount: new Prisma.Decimal(amount.toFixed(2)),
        referenceId: params.referenceId,
        orderId: params.orderId,
        description: params.description,
      },
    })

    return { newBalance: next, created }
  })

  return {
    alreadyProcessed: false,
    availableBalance: result.newBalance,
    transaction: {
      transactionId: result.created.transactionId,
      customerId: result.created.customerId,
      transactionType: "Debit",
      amount: Number(result.created.amount),
      referenceId: result.created.referenceId,
      orderId: result.created.orderId,
      description: result.created.description,
      createdAt: result.created.createdAt.toISOString(),
    },
  }
}

function mapReturnRequest(r: Prisma.ReturnRequestGetPayload<Record<string, never>>): ReturnRequestRecord {
  let images: string[] = []
  try {
    const parsed = JSON.parse(r.supportingImages)
    if (Array.isArray(parsed)) images = parsed
  } catch {}
  return {
    returnId: r.returnId,
    orderId: r.orderId,
    customerId: r.customerId,
    productId: r.productId,
    packId: r.packId,
    returnQuantity: r.returnQuantity,
    returnReason: r.returnReason,
    returnDescription: r.returnDescription,
    supportingImages: images,
    requestedAmount: Number(r.requestedAmount),
    approvedAmount: Number(r.approvedAmount),
    returnStatus: r.returnStatus as ReturnStatus,
    managerRemarks: r.managerRemarks,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    requestType: r.requestType as ReturnRequestType,
  }
}

export async function getReturnRequests(filters?: {
  orderId?: string
  customerId?: string
}): Promise<ReturnRequestRecord[]> {
  const rows = await prisma.returnRequest.findMany({
    where: {
      ...(filters?.orderId ? { orderId: filters.orderId } : {}),
      ...(filters?.customerId ? { customerId: filters.customerId } : {}),
    },
    orderBy: { createdAt: "desc" },
  })
  return rows.map(mapReturnRequest)
}

export async function getReturnRequestById(returnId: string): Promise<ReturnRequestRecord | null> {
  const r = await prisma.returnRequest.findUnique({ where: { returnId } })
  return r ? mapReturnRequest(r) : null
}

export async function createReturnRequest(params: {
  orderId: string
  customerId: string
  productId: string
  packId?: string
  returnQuantity: number
  returnReason: string
  returnDescription: string
  supportingImages?: string[]
  requestedAmount: number
  requestType?: ReturnRequestType
}): Promise<ReturnRequestRecord> {
  const returnId = `ret_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`
  const created = await prisma.returnRequest.create({
    data: {
      returnId,
      orderId: params.orderId,
      customerId: params.customerId,
      productId: params.productId,
      packId: params.packId || "",
      returnQuantity: params.returnQuantity,
      returnReason: params.returnReason,
      returnDescription: params.returnDescription,
      supportingImages: JSON.stringify(params.supportingImages || []),
      requestedAmount: new Prisma.Decimal(params.requestedAmount.toFixed(2)),
      approvedAmount: new Prisma.Decimal(0),
      returnStatus: "Pending",
      managerRemarks: "",
      requestType: params.requestType || "Return",
    },
  })
  return mapReturnRequest(created)
}

export async function updateReturnRequestStatus(params: {
  returnId: string
  nextStatus: ReturnStatus
  approvedAmount?: number
  managerRemarks?: string
}): Promise<{
  record: ReturnRequestRecord
  walletCredited?: { transactionId: string; availableBalance: number; alreadyProcessed: boolean }
}> {
  const updated = await prisma.returnRequest.update({
    where: { returnId: params.returnId },
    data: {
      returnStatus: params.nextStatus,
      ...(params.approvedAmount !== undefined
        ? { approvedAmount: new Prisma.Decimal(params.approvedAmount.toFixed(2)) }
        : {}),
      ...(params.managerRemarks !== undefined ? { managerRemarks: params.managerRemarks } : {}),
      updatedAt: new Date(),
    },
  })
  const record = mapReturnRequest(updated)
  if (params.nextStatus === "Wallet Credited" && record.customerId && record.approvedAmount > 0) {
    const credit = await creditCustomerWallet({
      customerId: record.customerId,
      amount: record.approvedAmount,
      referenceId: record.returnId,
      orderId: record.orderId,
      description: `Refund for return ${record.returnId}`,
    })
    return {
      record,
      walletCredited: {
        transactionId: credit.transaction.transactionId,
        availableBalance: credit.availableBalance,
        alreadyProcessed: credit.alreadyProcessed,
      },
    }
  }
  return { record }
}
