import crypto from "crypto"
import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { getProducts } from "@/lib/db/catalog"
import {
  ALLOWED_STATUS_TRANSITIONS,
  type Order,
  type OrderStatusHistoryItem,
  type ShipmentEventRecord,
} from "./types"

type PrismaOrderRow = Prisma.OrderGetPayload<Record<string, never>>

function mapOrder(o: PrismaOrderRow): Order {
  return {
    orderId: o.orderId,
    userId: o.userId,
    orderNumber: o.orderNumber,
    customerName: o.customerName,
    email: o.email,
    phoneNumber: o.phoneNumber,
    shippingAddress: o.shippingAddress,
    items: o.itemsRaw,
    product: o.itemsRaw,
    subtotal: Number(o.subtotal),
    shippingCharge: Number(o.shippingCharge),
    discount: Number(o.discount),
    totalAmount: Number(o.totalAmount),
    amount: Number(o.totalAmount),
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    orderStatus: o.orderStatus,
    status: o.orderStatus,
    transactionId: o.transactionId,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
    acceptedAt: o.acceptedAt?.toISOString() ?? "",
    rejectedAt: o.rejectedAt?.toISOString() ?? "",
    rejectionReason: o.rejectionReason ?? "",
    packingAt: o.packingAt?.toISOString() ?? "",
    readyToShipAt: o.readyToShipAt?.toISOString() ?? "",
    shippingAt: o.shippingAt?.toISOString() ?? "",
    collectedAt: o.collectedAt?.toISOString() ?? "",
    lastStatusUpdatedAt: o.lastStatusUpdatedAt?.toISOString() ?? "",
    lastStatusUpdatedBy: o.lastStatusUpdatedBy ?? "",
    deliveryPincode: o.deliveryPincode ?? "",
    deliveryLatitude: o.deliveryLatitude ?? null,
    deliveryLongitude: o.deliveryLongitude ?? null,
    shippingProvider: o.shippingProvider ?? "",
    shipmentActualWeight: o.shipmentActualWeight != null ? Number(o.shipmentActualWeight) : undefined,
    shipmentChargeableWeight:
      o.shipmentChargeableWeight != null ? Number(o.shipmentChargeableWeight) : undefined,
    shipmentDimensions: o.shipmentDimensions ?? "",
    shippingCalculationDate: o.shippingCalculationDate?.toISOString() ?? "",
    shipmentId: o.shipmentId ?? "",
    awbNumber: o.awbNumber ?? "",
    courierName: o.courierName ?? "",
    shipmentStatus: o.shipmentStatus ?? "",
    bookingStatus: o.bookingStatus ?? "",
    bookingDate: o.bookingDate?.toISOString() ?? "",
    pickupDate: o.pickupDate?.toISOString() ?? "",
    deliveryDate: o.deliveryDate?.toISOString() ?? "",
    lastTrackingEvent: o.lastTrackingEvent ?? "",
    lastTrackingUpdate: o.lastTrackingUpdate?.toISOString() ?? "",
    trackingUrl: o.trackingUrl ?? "",
    bookingError: o.bookingError ?? "",
    cancellationStatus: o.cancellationStatus ?? "",
    cancellationReason: o.cancellationReason ?? "",
    cancellationDate: o.cancellationDate?.toISOString() ?? "",
    invoiceNumber: o.invoiceNumber ?? "",
    invoiceDate: o.invoiceDate?.toISOString() ?? "",
    billingAddress: o.billingAddress ?? "",
    invoiceSnapshot: o.invoiceSnapshot ?? "",
    customerGstin: o.customerGstin ?? "",
    couponCode: o.couponCode ?? "",
    couponDiscountPercent:
      o.couponDiscountPercent != null ? Number(o.couponDiscountPercent) : undefined,
    couponDiscountAmount:
      o.couponDiscountAmount != null ? Number(o.couponDiscountAmount) : undefined,
    refundStatus: o.refundStatus ?? "",
    refundMethod: o.refundMethod ?? "",
    refundAmount: o.refundAmount != null ? Number(o.refundAmount) : undefined,
    refundTransactionId: o.refundTransactionId ?? "",
    refundDate: o.refundDate?.toISOString() ?? "",
    refundedBy: o.refundedBy ?? "",
    refundError: o.refundError ?? "",
    cancelledBy: o.cancelledBy ?? "",
    refundId: o.refundId ?? "",
    refundUpiId: o.refundUpiId ?? "",
    refundInitiatedAt: o.refundInitiatedAt?.toISOString() ?? "",
    refundEmailStatus: o.refundEmailStatus ?? "",
  }
}

export async function generateNextOrderId(): Promise<string> {
  const existing = await prisma.orderSequence.findMany({ select: { orderId: true } })
  let maxNum = 0
  for (const row of existing) {
    const m = row.orderId.match(/(\d+)$/)
    if (m) {
      const n = parseInt(m[1], 10)
      if (n > maxNum) maxNum = n
    }
  }
  const nextId = `ORD-${String(maxNum + 1).padStart(4, "0")}`
  await prisma.orderSequence.upsert({
    where: { orderId: nextId },
    create: { orderId: nextId, allocatedAt: new Date() },
    update: {},
  })
  return nextId
}

export async function appendOrder(orderData: Record<string, unknown>): Promise<string> {
  const orderId = String(orderData.orderId || (await generateNextOrderId()))
  const orderNumber = String(orderData.orderNumber || orderId)
  const totalAmount = Number(orderData.totalAmount ?? orderData.amount ?? 0)
  const subtotal = Number(orderData.subtotal ?? totalAmount)
  const shippingCharge = Number(orderData.shippingCharge ?? 0)
  const discount = Number(orderData.discount ?? 0)
  const itemsRaw = String(orderData.items ?? orderData.product ?? "[]")
  const now = new Date()

  let parsedItems: Array<Record<string, unknown>> = []
  try {
    const p = JSON.parse(itemsRaw)
    if (Array.isArray(p)) parsedItems = p
  } catch {}

  await prisma.$transaction(async (tx) => {
    await tx.order.create({
      data: {
        orderId,
        userId: String(orderData.userId || ""),
        orderNumber,
        customerName: String(orderData.customerName || ""),
        email: String(orderData.email || "").trim().toLowerCase(),
        phoneNumber: String(orderData.phoneNumber || ""),
        shippingAddress: String(orderData.shippingAddress || ""),
        itemsRaw,
        subtotal: new Prisma.Decimal(subtotal.toFixed(2)),
        shippingCharge: new Prisma.Decimal(shippingCharge.toFixed(2)),
        discount: new Prisma.Decimal(discount.toFixed(2)),
        totalAmount: new Prisma.Decimal(totalAmount.toFixed(2)),
        paymentMethod: String(orderData.paymentMethod || ""),
        paymentStatus: String(orderData.paymentStatus || "Pending"),
        orderStatus: String(orderData.orderStatus || "Pending"),
        transactionId: String(orderData.transactionId || orderData.paymentId || ""),
        deliveryPincode: orderData.deliveryPincode ? String(orderData.deliveryPincode) : null,
        deliveryLatitude:
          typeof orderData.deliveryLatitude === "number" && Number.isFinite(orderData.deliveryLatitude)
            ? orderData.deliveryLatitude
            : null,
        deliveryLongitude:
          typeof orderData.deliveryLongitude === "number" && Number.isFinite(orderData.deliveryLongitude)
            ? orderData.deliveryLongitude
            : null,
        shippingProvider: orderData.shippingProvider ? String(orderData.shippingProvider) : null,
        shipmentActualWeight:
          orderData.shipmentActualWeight != null
            ? new Prisma.Decimal(Number(orderData.shipmentActualWeight).toFixed(3))
            : null,
        shipmentChargeableWeight:
          orderData.shipmentChargeableWeight != null
            ? new Prisma.Decimal(Number(orderData.shipmentChargeableWeight).toFixed(3))
            : null,
        shipmentDimensions: orderData.shipmentDimensions ? String(orderData.shipmentDimensions) : null,
        billingAddress: orderData.billingAddress ? String(orderData.billingAddress) : null,
        customerGstin: orderData.customerGstin ? String(orderData.customerGstin) : null,
        couponCode: orderData.couponCode ? String(orderData.couponCode) : null,
        couponDiscountPercent:
          orderData.couponDiscountPercent != null
            ? new Prisma.Decimal(Number(orderData.couponDiscountPercent).toFixed(2))
            : null,
        couponDiscountAmount:
          orderData.couponDiscountAmount != null
            ? new Prisma.Decimal(Number(orderData.couponDiscountAmount).toFixed(2))
            : null,
        createdAt: now,
        updatedAt: now,
      },
    })

    for (const item of parsedItems) {
      const qty = Number(item.quantity) || 1
      const unitPrice = Number(item.effectivePrice ?? item.price ?? item.unitPrice ?? 0)
      const itemGstRate = item.gstRate != null ? Number(item.gstRate) : null
      const itemTaxable = item.taxableValue != null ? Number(item.taxableValue) : unitPrice * qty
      const itemGstAmount = item.gstAmount != null ? Number(item.gstAmount) : null
      await tx.orderItem.create({
        data: {
          orderId,
          productId: String(item.productId || item.id || ""),
          productName: String(item.name || item.productName || "Item"),
          sku: String(item.sku || ""),
          colorName: String(item.colorName || (item.selectedColor as { name?: string })?.name || ""),
          packLabel: String(item.packLabel || (item.selectedPack as { label?: string })?.label || ""),
          packId: String(item.packId || (item.selectedPack as { id?: string })?.id || ""),
          quantity: qty,
          unitPrice: new Prisma.Decimal(unitPrice.toFixed(2)),
          totalPrice: new Prisma.Decimal((unitPrice * qty).toFixed(2)),
          hsn: String(item.hsn || ""),
          gstRate: itemGstRate != null && Number.isFinite(itemGstRate) ? new Prisma.Decimal(itemGstRate.toFixed(2)) : null,
          taxableValue: Number.isFinite(itemTaxable) ? new Prisma.Decimal(itemTaxable.toFixed(2)) : null,
          gstAmount: itemGstAmount != null && Number.isFinite(itemGstAmount) ? new Prisma.Decimal(itemGstAmount.toFixed(2)) : null,
        },
      })
    }

    await tx.payment.create({
      data: {
        orderId,
        gateway: String(orderData.paymentMethod || "").toLowerCase().includes("wallet")
          ? "Wallet"
          : "Razorpay",
        transactionId: String(orderData.transactionId || orderData.paymentId || ""),
        paymentMethod: String(orderData.paymentMethod || ""),
        paymentStatus: String(orderData.paymentStatus || "Pending"),
        amount: new Prisma.Decimal(totalAmount.toFixed(2)),
        currency: "INR",
      },
    })
  })

  return orderId
}

export async function getOrdersByEmail(email: string): Promise<Order[]> {
  const rows = await prisma.order.findMany({
    where: { email: { equals: email.trim().toLowerCase(), mode: "insensitive" } },
    orderBy: { createdAt: "desc" },
  })
  return rows.map(mapOrder)
}

export async function getOrdersByUserId(userId: string): Promise<Order[]> {
  const rows = await prisma.order.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  })
  return rows.map(mapOrder)
}

export async function getAllOrders(): Promise<Order[]> {
  const rows = await prisma.order.findMany({ orderBy: { createdAt: "desc" } })
  return rows.map(mapOrder)
}

export async function getOrderByPaymentId(paymentId: string): Promise<Order | null> {
  const o = await prisma.order.findFirst({
    where: { OR: [{ transactionId: paymentId }, { orderId: paymentId }] },
  })
  return o ? mapOrder(o) : null
}

export async function ensureOrderInvoice(orderIdOrPaymentId: string) {
  const o = await prisma.order.findFirst({
    where: { OR: [{ orderId: orderIdOrPaymentId }, { transactionId: orderIdOrPaymentId }] },
  })
  if (!o) return null
  const mapped = mapOrder(o)
  const { buildGstInvoiceFromOrder, generateUniqueInvoiceNumber } = await import("@/lib/gst-invoice")
  if (mapped.invoiceNumber && mapped.invoiceSnapshot) {
    return { order: mapped, invoice: buildGstInvoiceFromOrder(mapped) }
  }
  const [allOrders, catalogProducts] = await Promise.all([
    getAllOrders(),
    getProducts(true).catch(() => []),
  ])
  const invoiceNumber = mapped.invoiceNumber || generateUniqueInvoiceNumber(allOrders, mapped.createdAt)
  const invoiceDate = mapped.invoiceDate || mapped.createdAt || new Date().toISOString()
  const billingAddress = mapped.billingAddress || mapped.shippingAddress || ""
  const invoice = buildGstInvoiceFromOrder(mapped, catalogProducts, invoiceNumber, invoiceDate)
  const snapshotJson = JSON.stringify(invoice)

  const updated = await prisma.order.update({
    where: { orderId: o.orderId },
    data: {
      invoiceNumber,
      invoiceDate: new Date(invoiceDate),
      billingAddress,
      invoiceSnapshot: snapshotJson,
    },
  })
  return { order: mapOrder(updated), invoice }
}

export async function getOrderStatusHistory(orderId?: string): Promise<OrderStatusHistoryItem[]> {
  const rows = await prisma.orderStatusHistory.findMany({
    where: orderId ? { orderId } : undefined,
    orderBy: { changedAt: "asc" },
  })
  return rows.map((r) => ({
    historyId: r.historyId,
    orderId: r.orderId,
    previousStatus: r.previousStatus,
    newStatus: r.newStatus,
    changedAt: r.changedAt.toISOString(),
    changedBy: r.changedBy,
    remarks: r.remarks,
  }))
}

export async function appendOrderStatusHistory(
  item: Omit<OrderStatusHistoryItem, "rowIndex" | "historyId"> & { historyId?: string }
): Promise<OrderStatusHistoryItem> {
  const historyId = item.historyId || `hist_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`
  const created = await prisma.orderStatusHistory.create({
    data: {
      historyId,
      orderId: item.orderId,
      previousStatus: item.previousStatus,
      newStatus: item.newStatus,
      changedAt: item.changedAt ? new Date(item.changedAt) : new Date(),
      changedBy: item.changedBy || "system",
      remarks: item.remarks || "",
    },
  })
  return {
    historyId: created.historyId,
    orderId: created.orderId,
    previousStatus: created.previousStatus,
    newStatus: created.newStatus,
    changedAt: created.changedAt.toISOString(),
    changedBy: created.changedBy,
    remarks: created.remarks,
  }
}

export async function transitionOrderStatus(params: {
  orderId: string
  newStatus: string
  changedBy?: string
  remarks?: string
  rejectionReason?: string
  bypassValidation?: boolean
}): Promise<{ success: boolean; error?: string; order?: Order }> {
  const existing = await prisma.order.findUnique({ where: { orderId: params.orderId } })
  if (!existing) return { success: false, error: "Order not found" }

  const prevStatus = existing.orderStatus || "Pending"
  if (!params.bypassValidation) {
    const allowed = ALLOWED_STATUS_TRANSITIONS[prevStatus] || []
    if (!allowed.includes(params.newStatus) && prevStatus !== params.newStatus) {
      return {
        success: false,
        error: `Cannot transition order from ${prevStatus} to ${params.newStatus}`,
      }
    }
  }

  const now = new Date()
  const timestampPatch: Prisma.OrderUpdateInput = {
    orderStatus: params.newStatus,
    lastStatusUpdatedAt: now,
    lastStatusUpdatedBy: params.changedBy || "manager",
    updatedAt: now,
  }
  if (params.newStatus === "Accepted") timestampPatch.acceptedAt = now
  if (params.newStatus === "Rejected") {
    timestampPatch.rejectedAt = now
    const reason = params.rejectionReason || params.remarks
    if (reason) timestampPatch.rejectionReason = reason
  }
  if (params.newStatus === "Packing") timestampPatch.packingAt = now
  if (params.newStatus === "Ready to Ship") timestampPatch.readyToShipAt = now
  if (params.newStatus === "Shipping") timestampPatch.shippingAt = now
  if (params.newStatus === "Collected" || params.newStatus === "Collected by Customer") {
    timestampPatch.collectedAt = now
  }
  if (params.newStatus === "Cancelled") {
    timestampPatch.cancellationStatus = "Cancelled"
    timestampPatch.cancellationDate = now
    if (params.remarks) timestampPatch.cancellationReason = params.remarks
    timestampPatch.cancelledBy = params.changedBy || "customer"
  }

  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.order.update({ where: { orderId: params.orderId }, data: timestampPatch })
    await tx.orderStatusHistory.create({
      data: {
        historyId: `hist_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
        orderId: params.orderId,
        previousStatus: prevStatus,
        newStatus: params.newStatus,
        changedAt: now,
        changedBy: params.changedBy || "manager",
        remarks: params.remarks || "",
      },
    })
    return u
  })

  return { success: true, order: mapOrder(updated) }
}

export async function acceptOrder(orderId: string, changedBy = "manager") {
  return transitionOrderStatus({ orderId, newStatus: "Accepted", changedBy })
}

export async function rejectOrder(orderId: string, rejectionReason: string, changedBy = "manager") {
  return transitionOrderStatus({
    orderId,
    newStatus: "Rejected",
    changedBy,
    remarks: rejectionReason,
  })
}

export async function cancelOrderByCustomer(orderId: string, reason: string, changedBy = "customer") {
  return transitionOrderStatus({
    orderId,
    newStatus: "Cancelled",
    changedBy,
    remarks: reason,
  })
}

export async function updateOrderStatusByPaymentId(
  paymentId: string,
  paymentStatus: string,
  orderStatus: string
): Promise<boolean> {
  const existing = await prisma.order.findFirst({
    where: { OR: [{ transactionId: paymentId }, { orderId: paymentId }] },
  })
  if (!existing) return false
  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { orderId: existing.orderId },
      data: { paymentStatus, orderStatus, updatedAt: new Date() },
    })
    await tx.payment.updateMany({
      where: { orderId: existing.orderId },
      data: { paymentStatus, updatedAt: new Date() },
    })
  })
  return true
}

export async function saveOrderRefundDetails(params: {
  orderId: string
  refundStatus?: string
  refundMethod?: string
  refundAmount?: number
  refundTransactionId?: string
  refundDate?: string
  refundedBy?: string
  refundError?: string
  cancelledBy?: string
  refundId?: string
  refundUpiId?: string
  refundInitiatedAt?: string
  refundEmailStatus?: string
}): Promise<{ success: boolean; order?: Order; error?: string }> {
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const o = await tx.order.update({
        where: { orderId: params.orderId },
        data: {
          ...(params.refundStatus !== undefined ? { refundStatus: params.refundStatus } : {}),
          ...(params.refundMethod !== undefined ? { refundMethod: params.refundMethod } : {}),
          ...(params.refundAmount !== undefined
            ? { refundAmount: new Prisma.Decimal(params.refundAmount.toFixed(2)) }
            : {}),
          ...(params.refundTransactionId !== undefined
            ? { refundTransactionId: params.refundTransactionId }
            : {}),
          ...(params.refundDate !== undefined
            ? { refundDate: params.refundDate ? new Date(params.refundDate) : null }
            : {}),
          ...(params.refundedBy !== undefined ? { refundedBy: params.refundedBy } : {}),
          ...(params.refundError !== undefined ? { refundError: params.refundError } : {}),
          ...(params.cancelledBy !== undefined ? { cancelledBy: params.cancelledBy } : {}),
          ...(params.refundId !== undefined ? { refundId: params.refundId } : {}),
          ...(params.refundUpiId !== undefined ? { refundUpiId: params.refundUpiId } : {}),
          ...(params.refundInitiatedAt !== undefined
            ? { refundInitiatedAt: params.refundInitiatedAt ? new Date(params.refundInitiatedAt) : null }
            : {}),
          ...(params.refundEmailStatus !== undefined
            ? { refundEmailStatus: params.refundEmailStatus }
            : {}),
          updatedAt: new Date(),
        },
      })
      await tx.payment.updateMany({
        where: { orderId: params.orderId },
        data: {
          ...(params.refundStatus !== undefined ? { refundStatus: params.refundStatus } : {}),
          ...(params.refundId !== undefined ? { refundId: params.refundId } : {}),
          ...(params.refundAmount !== undefined
            ? { refundAmount: new Prisma.Decimal(params.refundAmount.toFixed(2)) }
            : {}),
          ...(params.refundDate !== undefined
            ? { refundedAt: params.refundDate ? new Date(params.refundDate) : null }
            : {}),
        },
      })
      return o
    })
    return { success: true, order: mapOrder(updated) }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export async function getShipmentEvents(orderId?: string): Promise<ShipmentEventRecord[]> {
  const rows = await prisma.shipmentEvent.findMany({
    where: orderId ? { orderId } : undefined,
    orderBy: { createdAt: "desc" },
  })
  return rows.map((r) => ({
    eventId: r.eventId,
    orderId: r.orderId,
    awbNumber: r.awbNumber,
    eventStatus: r.eventStatus,
    eventType: r.eventType,
    eventLocation: r.eventLocation,
    instructions: r.instructions,
    eventTimestamp: r.eventTimestamp,
    source: r.source,
    createdAt: r.createdAt.toISOString(),
  }))
}

export async function appendShipmentEvent(
  event: Omit<ShipmentEventRecord, "rowIndex" | "createdAt">
): Promise<void> {
  await prisma.shipmentEvent.create({
    data: {
      eventId: event.eventId || `shp_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      orderId: event.orderId,
      awbNumber: event.awbNumber,
      eventStatus: event.eventStatus,
      eventType: event.eventType,
      eventLocation: event.eventLocation,
      instructions: event.instructions,
      eventTimestamp: event.eventTimestamp,
      source: event.source,
      createdAt: new Date(),
    },
  })
}

export async function saveOrderShipmentBooking(params: {
  orderId: string
  shipmentId: string
  awbNumber: string
  courierName: string
  shipmentStatus?: string
  bookingStatus?: string
  trackingUrl?: string
  bookingDate?: string
  changedBy?: string
}): Promise<Order | null> {
  try {
    const updated = await prisma.order.update({
      where: { orderId: params.orderId },
      data: {
        shipmentId: params.shipmentId,
        awbNumber: params.awbNumber,
        courierName: params.courierName,
        shipmentStatus: params.shipmentStatus ?? "Booked",
        bookingStatus: params.bookingStatus ?? "Booked",
        trackingUrl: params.trackingUrl ?? "",
        bookingDate: params.bookingDate ? new Date(params.bookingDate) : new Date(),
        bookingError: "",
        updatedAt: new Date(),
      },
    })
    return mapOrder(updated)
  } catch {
    return null
  }
}

export async function saveOrderBookingFailure(params: {
  orderId: string
  bookingError?: string
  errorMessage?: string
  changedBy?: string
}): Promise<void> {
  await prisma.order.update({
    where: { orderId: params.orderId },
    data: {
      bookingStatus: "Failed",
      bookingError: params.bookingError ?? params.errorMessage ?? "Booking failed",
      updatedAt: new Date(),
    },
  }).catch(() => {})
}

export async function applyDelhiveryTrackingEvent(params: {
  orderId?: string
  awbNumber?: string
  shipmentStatus: string
  eventStatus?: string
  eventType: string
  eventLocation?: string
  instructions?: string
  eventTimestamp?: string
  source: string
  mappedOrderStatus?: string
  isPickedUp?: boolean
  isDelivered?: boolean
  isCancelled?: boolean
  isRto?: boolean
  isException?: boolean
  pickupDate?: string
  deliveryDate?: string
  initiatorEmail?: string
}): Promise<{
  matched: boolean
  orderId?: string
  previousOrderStatus?: string
  newOrderStatus?: string
  duplicateEvent?: boolean
}> {
  const order = await prisma.order.findFirst({
    where: params.orderId
      ? { orderId: params.orderId }
      : params.awbNumber
        ? { awbNumber: params.awbNumber }
        : undefined,
  })
  if (!order) return { matched: false }

  const prevStatus = order.orderStatus
  const nextStatus = params.mappedOrderStatus || prevStatus
  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { orderId: order.orderId },
      data: {
        shipmentStatus: params.shipmentStatus,
        lastTrackingEvent: `${params.eventStatus || params.shipmentStatus} - ${params.eventLocation || ""}`.trim(),
        lastTrackingUpdate: new Date(),
        ...(params.mappedOrderStatus ? { orderStatus: params.mappedOrderStatus } : {}),
        ...(params.pickupDate ? { pickupDate: new Date(params.pickupDate) } : {}),
        ...(params.deliveryDate ? { deliveryDate: new Date(params.deliveryDate) } : {}),
        updatedAt: new Date(),
      },
    })
    await tx.shipmentEvent.create({
      data: {
        eventId: `dlv_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
        orderId: order.orderId,
        awbNumber: params.awbNumber || order.awbNumber || "",
        eventStatus: params.eventStatus || params.shipmentStatus,
        eventType: params.eventType,
        eventLocation: params.eventLocation || "",
        instructions: params.instructions || "",
        eventTimestamp: params.eventTimestamp || new Date().toISOString(),
        source: params.source,
        createdAt: new Date(),
      },
    })
  })
  return {
    matched: true,
    orderId: order.orderId,
    previousOrderStatus: prevStatus,
    newOrderStatus: nextStatus,
    duplicateEvent: false,
  }
}

export async function saveOrderShipmentCancellation(params: {
  orderId: string
  awbNumber?: string
  shipmentStatus?: string
  cancellationStatus?: string
  cancellationReason?: string
  changedBy?: string
  confirmedCancelled?: boolean
  isRto?: boolean
  apiMessage?: string
}): Promise<{ alreadyCancelled?: boolean; order: Order | null }> {
  try {
    const existing = await prisma.order.findUnique({ where: { orderId: params.orderId } })
    if (!existing) return { order: null }
    if (existing.cancellationStatus === "Cancelled") {
      return { alreadyCancelled: true, order: mapOrder(existing) }
    }
    const updated = await prisma.order.update({
      where: { orderId: params.orderId },
      data: {
        cancellationStatus: params.cancellationStatus ?? "Cancelled",
        cancellationReason: params.cancellationReason ?? "",
        cancellationDate: new Date(),
        shipmentStatus: params.shipmentStatus ?? "Cancelled",
        updatedAt: new Date(),
      },
    })
    return { alreadyCancelled: false, order: mapOrder(updated) }
  } catch {
    return { order: null }
  }
}

export async function getPaginatedOrdersFromDb(params: {
  page: number
  limit: number
  status?: string
  search?: string
}, _options?: unknown) {
  const page = Math.max(1, params.page)
  const limit = Math.max(1, Math.min(100, params.limit))
  const where: Prisma.OrderWhereInput = {}
  if (params.status && params.status !== "All") {
    where.orderStatus = params.status
  }
  if (params.search && params.search.trim()) {
    const q = params.search.trim()
    where.OR = [
      { orderId: { contains: q, mode: "insensitive" } },
      { orderNumber: { contains: q, mode: "insensitive" } },
      { customerName: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { awbNumber: { contains: q, mode: "insensitive" } },
    ]
  }
  const [total, rows] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ])
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const startIndex = total === 0 ? 0 : (page - 1) * limit + 1
  const endIndex = Math.min(total, page * limit)
  return {
    orders: rows.map(mapOrder),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      startIndex,
      endIndex,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  }
}

export async function getOrderStatusCountsFromDb(): Promise<Record<string, number>> {
  const grouped = await prisma.order.groupBy({
    by: ["orderStatus"],
    _count: { orderStatus: true },
  })
  const counts: Record<string, number> = {}
  for (const g of grouped) {
    counts[g.orderStatus] = g._count.orderStatus
  }
  return counts
}
