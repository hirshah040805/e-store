import { prisma } from "@/lib/prisma"

export type SalesPeriod = "daily" | "weekly" | "monthly" | "yearly" | "custom"

export interface SalesDateRange {
  period: SalesPeriod
  startUtc: Date
  endUtc: Date
  startIstDate: string // YYYY-MM-DD
  endIstDate: string   // YYYY-MM-DD
  label: string
}

const IST_OFFSET_MS = 330 * 60 * 1000 // UTC+05:30

function toIstParts(utcDate: Date) {
  const ist = new Date(utcDate.getTime() + IST_OFFSET_MS)
  return {
    year: ist.getUTCFullYear(),
    month: ist.getUTCMonth(), // 0-indexed
    day: ist.getUTCDate(),
    dayOfWeek: ist.getUTCDay(), // 0=Sun..6=Sat
  }
}

function istMidnightToUtc(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month, day, 0, 0, 0, 0) - IST_OFFSET_MS)
}

function istEndOfDayToUtc(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month, day, 23, 59, 59, 999) - IST_OFFSET_MS)
}

function formatYmd(year: number, month: number, day: number): string {
  const d = new Date(Date.UTC(year, month, day))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`
}

function formatIstDisplay(utcDate: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(utcDate)
}

export function resolveSalesDateRange(params: {
  period: SalesPeriod
  offset?: number
  startDate?: string
  endDate?: string
  now?: Date
}): { ok: true; range: SalesDateRange } | { ok: false; error: string } {
  const period = params.period
  const offset = Math.trunc(params.offset || 0)
  const now = params.now || new Date()
  const istNow = toIstParts(now)

  if (period === "custom") {
    const s = (params.startDate || "").trim()
    const e = (params.endDate || "").trim()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !/^\d{4}-\d{2}-\d{2}$/.test(e)) {
      return { ok: false, error: "Please select valid start and end dates." }
    }
    const [sy, sm, sd] = s.split("-").map(Number)
    const [ey, em, ed] = e.split("-").map(Number)
    const startUtc = istMidnightToUtc(sy, sm - 1, sd)
    const endUtc = istEndOfDayToUtc(ey, em - 1, ed)
    if (startUtc.getTime() > endUtc.getTime()) {
      return { ok: false, error: "Start date cannot be later than end date." }
    }
    return {
      ok: true,
      range: {
        period,
        startUtc,
        endUtc,
        startIstDate: s,
        endIstDate: e,
        label: `${formatIstDisplay(startUtc)} – ${formatIstDisplay(endUtc)}`,
      },
    }
  }

  if (period === "daily") {
    const target = new Date(Date.UTC(istNow.year, istNow.month, istNow.day + offset))
    const y = target.getUTCFullYear()
    const m = target.getUTCMonth()
    const d = target.getUTCDate()
    const startUtc = istMidnightToUtc(y, m, d)
    const endUtc = istEndOfDayToUtc(y, m, d)
    const ymd = formatYmd(y, m, d)
    return {
      ok: true,
      range: {
        period,
        startUtc,
        endUtc,
        startIstDate: ymd,
        endIstDate: ymd,
        label: formatIstDisplay(startUtc),
      },
    }
  }

  if (period === "weekly") {
    // Monday-based week in IST
    const mondayOffset = (istNow.dayOfWeek + 6) % 7
    const startDate = new Date(Date.UTC(istNow.year, istNow.month, istNow.day - mondayOffset + offset * 7))
    const endDate = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate() + 6))
    const startUtc = istMidnightToUtc(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate())
    const endUtc = istEndOfDayToUtc(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate())
    return {
      ok: true,
      range: {
        period,
        startUtc,
        endUtc,
        startIstDate: formatYmd(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate()),
        endIstDate: formatYmd(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate()),
        label: `${formatIstDisplay(startUtc)} – ${formatIstDisplay(endUtc)}`,
      },
    }
  }

  if (period === "monthly") {
    const target = new Date(Date.UTC(istNow.year, istNow.month + offset, 1))
    const y = target.getUTCFullYear()
    const m = target.getUTCMonth()
    const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
    const startUtc = istMidnightToUtc(y, m, 1)
    const endUtc = istEndOfDayToUtc(y, m, lastDay)
    const monthLabel = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      month: "long",
      year: "numeric",
    }).format(startUtc)
    return {
      ok: true,
      range: {
        period,
        startUtc,
        endUtc,
        startIstDate: formatYmd(y, m, 1),
        endIstDate: formatYmd(y, m, lastDay),
        label: monthLabel,
      },
    }
  }

  // yearly
  const y = istNow.year + offset
  const startUtc = istMidnightToUtc(y, 0, 1)
  const endUtc = istEndOfDayToUtc(y, 11, 31)
  return {
    ok: true,
    range: {
      period: "yearly",
      startUtc,
      endUtc,
      startIstDate: `${y}-01-01`,
      endIstDate: `${y}-12-31`,
      label: `${y}`,
    },
  }
}

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100
}

function isCancelledStatus(orderStatus: string): boolean {
  const s = orderStatus.trim().toLowerCase()
  return s === "cancelled" || s === "canceled" || s === "rejected"
}

function isPaidStatus(paymentStatus: string): boolean {
  const s = paymentStatus.trim().toLowerCase()
  return s === "paid" || s === "completed" || s === "captured" || s === "success" || s === "wallet"
}

function isFailedStatus(paymentStatus: string): boolean {
  const s = paymentStatus.trim().toLowerCase()
  return s === "failed"
}

export interface SalesReportResult {
  range: {
    period: SalesPeriod
    startIstDate: string
    endIstDate: string
    label: string
  }
  summary: {
    totalRevenue: number
    grossSales: number
    netSales: number
    totalGst: number
    totalDeliveryCharges: number
    totalDiscounts: number
    totalWalletUsage: number
    totalOrders: number
    successfulOrders: number
    pendingOrders: number
    cancelledOrders: number
    failedPayments: number
    successfulPaymentsCount: number
    pendingPaymentsCount: number
    refundedAmount: number
    totalProductsSold: number
    averageOrderValue: number
  }
  revenueTrend: Array<{ bucket: string; label: string; revenue: number; orders: number }>
  ordersOverview: {
    successful: number
    pending: number
    cancelled: number
  }
  topProducts: Array<{ productId: string; name: string; quantity: number; revenue: number }>
  categoryPerformance: Array<{ category: string; quantity: number; revenue: number }>
  orders: Array<{
    orderId: string
    orderNumber: string
    createdAt: string
    customerName: string
    email: string
    productDetails: string
    quantity: number
    subtotal: number
    gst: number
    discount: number
    deliveryCharge: number
    finalAmount: number
    walletUsed: number
    paymentStatus: string
    orderStatus: string
  }>
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export async function generateSalesReport(params: {
  range: SalesDateRange
  search?: string
  paymentStatus?: string
  orderStatus?: string
  sortBy?: "date" | "amount"
  sortDir?: "asc" | "desc"
  page?: number
  limit?: number
  exportAllRows?: boolean
}): Promise<SalesReportResult> {
  const { range } = params

  const [orders, products] = await Promise.all([
    prisma.order.findMany({
      where: {
        createdAt: {
          gte: range.startUtc,
          lte: range.endUtc,
        },
      },
      include: {
        orderItems: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.product.findMany({
      select: {
        productId: true,
        slug: true,
        categoryName: true,
        category: { select: { categoryName: true } },
      },
    }),
  ])

  const orderIds = orders.map((o) => o.orderId)
  const walletDebits =
    orderIds.length > 0
      ? await prisma.walletTransaction.findMany({
          where: {
            orderId: { in: orderIds },
            transactionType: { in: ["DEBIT", "ORDER_PAYMENT", "debit"] },
          },
          select: { orderId: true, amount: true },
        })
      : []

  const walletByOrder = new Map<string, number>()
  for (const w of walletDebits) {
    walletByOrder.set(w.orderId, round2((walletByOrder.get(w.orderId) || 0) + Number(w.amount || 0)))
  }

  const categoryByProductId = new Map<string, string>()
  for (const p of products) {
    const resolvedCategory = p.category?.categoryName?.trim() || p.categoryName?.trim() || "Uncategorized"
    categoryByProductId.set(p.productId, resolvedCategory)
    if (p.slug) categoryByProductId.set(p.slug, resolvedCategory)
  }

  let grossSales = 0
  let netSales = 0
  let totalGst = 0
  let totalDeliveryCharges = 0
  let totalDiscounts = 0
  let totalWalletUsage = 0
  let successfulOrders = 0
  let pendingOrders = 0
  let cancelledOrders = 0
  let failedPayments = 0
  let successfulPaymentsCount = 0
  let pendingPaymentsCount = 0
  let refundedAmount = 0
  let totalProductsSold = 0

  const trendMap = new Map<string, { label: string; revenue: number; orders: number }>()
  const productMap = new Map<string, { productId: string; name: string; quantity: number; revenue: number }>()
  const categoryMap = new Map<string, { category: string; quantity: number; revenue: number }>()

  const useMonthlyBuckets = range.period === "yearly"

  const mappedOrders: SalesReportResult["orders"] = []

  for (const o of orders) {
    const cancelled = isCancelledStatus(o.orderStatus)
    const paid = isPaidStatus(o.paymentStatus)
    const failed = isFailedStatus(o.paymentStatus)
    const isSuccessfulSale = paid && !cancelled

    if (cancelled) {
      cancelledOrders += 1
    } else if (paid) {
      successfulOrders += 1
    } else {
      pendingOrders += 1
    }

    if (paid) successfulPaymentsCount += 1
    else if (failed) failedPayments += 1
    else pendingPaymentsCount += 1

    const refAmt = Number(o.refundAmount || 0)
    if (refAmt > 0 && (o.refundStatus || "").toLowerCase() !== "rejected") {
      refundedAmount = round2(refundedAmount + refAmt)
    }

    const orderItems = o.orderItems || []
    let itemQty = 0
    let itemGst = 0
    let itemTaxable = 0
    for (const it of orderItems) {
      itemQty += it.quantity
      itemGst = round2(itemGst + Number(it.gstAmount || 0))
      itemTaxable = round2(itemTaxable + Number(it.taxableValue ?? it.totalPrice ?? 0))
    }

    const subtotalNum = Number(o.subtotal || itemTaxable)
    const shippingNum = Number(o.shippingCharge || 0)
    const discountNum = Number(o.discount || o.couponDiscountAmount || 0)
    const finalNum = Number(o.totalAmount || 0)
    const walletUsed = walletByOrder.get(o.orderId) || 0

    if (isSuccessfulSale) {
      grossSales = round2(grossSales + subtotalNum + itemGst)
      netSales = round2(netSales + finalNum)
      totalGst = round2(totalGst + itemGst)
      totalDeliveryCharges = round2(totalDeliveryCharges + shippingNum)
      totalDiscounts = round2(totalDiscounts + discountNum)
      totalWalletUsage = round2(totalWalletUsage + walletUsed)
      totalProductsSold += itemQty

      const istParts = toIstParts(o.createdAt)
      const bucketKey = useMonthlyBuckets
        ? `${istParts.year}-${String(istParts.month + 1).padStart(2, "0")}`
        : formatYmd(istParts.year, istParts.month, istParts.day)
      const bucketLabel = useMonthlyBuckets
        ? new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", month: "short" }).format(o.createdAt)
        : new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short" }).format(o.createdAt)

      const existingBucket = trendMap.get(bucketKey) || { label: bucketLabel, revenue: 0, orders: 0 }
      existingBucket.revenue = round2(existingBucket.revenue + finalNum)
      existingBucket.orders += 1
      trendMap.set(bucketKey, existingBucket)

      for (const it of orderItems) {
        const pid = it.productId || it.productName
        const pEntry = productMap.get(pid) || {
          productId: pid,
          name: it.productName,
          quantity: 0,
          revenue: 0,
        }
        pEntry.quantity += it.quantity
        pEntry.revenue = round2(pEntry.revenue + Number(it.totalPrice || 0))
        productMap.set(pid, pEntry)

        const cat = categoryByProductId.get(it.productId) || "Other"
        const cEntry = categoryMap.get(cat) || { category: cat, quantity: 0, revenue: 0 }
        cEntry.quantity += it.quantity
        cEntry.revenue = round2(cEntry.revenue + Number(it.totalPrice || 0))
        categoryMap.set(cat, cEntry)
      }
    }

    const detailsSummary =
      orderItems.length > 0
        ? orderItems
            .map((it) => `${it.productName}${it.packLabel ? ` (${it.packLabel})` : ""} × ${it.quantity}`)
            .join("; ")
        : "—"

    mappedOrders.push({
      orderId: o.orderId,
      orderNumber: o.orderNumber,
      createdAt: o.createdAt.toISOString(),
      customerName: o.customerName,
      email: o.email,
      productDetails: detailsSummary,
      quantity: itemQty,
      subtotal: round2(subtotalNum),
      gst: round2(itemGst),
      discount: round2(discountNum),
      deliveryCharge: round2(shippingNum),
      finalAmount: round2(finalNum),
      walletUsed: round2(walletUsed),
      paymentStatus: o.paymentStatus,
      orderStatus: o.orderStatus,
    })
  }

  // Filter detailed order records
  const searchClean = (params.search || "").trim().toLowerCase()
  const payFilter = (params.paymentStatus || "").trim().toLowerCase()
  const ordFilter = (params.orderStatus || "").trim().toLowerCase()

  let filteredOrders = mappedOrders.filter((row) => {
    if (searchClean) {
      const hay = `${row.orderNumber} ${row.orderId} ${row.customerName} ${row.email} ${row.productDetails}`.toLowerCase()
      if (!hay.includes(searchClean)) return false
    }
    if (payFilter && payFilter !== "all" && row.paymentStatus.toLowerCase() !== payFilter) {
      return false
    }
    if (ordFilter && ordFilter !== "all" && row.orderStatus.toLowerCase() !== ordFilter) {
      return false
    }
    return true
  })

  const sortBy = params.sortBy === "amount" ? "amount" : "date"
  const sortDir = params.sortDir === "asc" ? 1 : -1
  filteredOrders = filteredOrders.sort((a, b) => {
    if (sortBy === "amount") {
      return (a.finalAmount - b.finalAmount) * sortDir
    }
    return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * sortDir
  })

  const totalFiltered = filteredOrders.length
  const limit = Math.max(1, Math.min(100, params.limit || 15))
  const totalPages = Math.max(1, Math.ceil(totalFiltered / limit))
  const page = Math.max(1, Math.min(totalPages, params.page || 1))
  const pagedOrders = params.exportAllRows
    ? filteredOrders
    : filteredOrders.slice((page - 1) * limit, page * limit)

  const revenueTrend = Array.from(trendMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([bucket, val]) => ({ bucket, ...val }))

  const topProducts = Array.from(productMap.values())
    .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
    .slice(0, 8)

  const categoryPerformance = Array.from(categoryMap.values()).sort(
    (a, b) => b.revenue - a.revenue || b.quantity - a.quantity
  )

  return {
    range: {
      period: range.period,
      startIstDate: range.startIstDate,
      endIstDate: range.endIstDate,
      label: range.label,
    },
    summary: {
      totalRevenue: netSales,
      grossSales,
      netSales,
      totalGst,
      totalDeliveryCharges,
      totalDiscounts,
      totalWalletUsage,
      totalOrders: orders.length,
      successfulOrders,
      pendingOrders,
      cancelledOrders,
      failedPayments,
      successfulPaymentsCount,
      pendingPaymentsCount,
      refundedAmount,
      totalProductsSold,
      averageOrderValue: successfulOrders > 0 ? round2(netSales / successfulOrders) : 0,
    },
    revenueTrend,
    ordersOverview: {
      successful: successfulOrders,
      pending: pendingOrders,
      cancelled: cancelledOrders,
    },
    topProducts,
    categoryPerformance,
    orders: pagedOrders,
    pagination: {
      page,
      limit,
      total: totalFiltered,
      totalPages,
    },
  }
}
