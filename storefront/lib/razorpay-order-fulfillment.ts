import { revalidatePath } from "next/cache"
import {
  appendOrder,
  appendOrderStatusHistory,
  confirmCouponRedemption,
  deductStockForOrder,
  debitCustomerWallet,
  generateNextOrderId,
  getOrderByPaymentId,
  getProducts,
  getUserByEmail,
  logUserActivity,
  withCouponLock,
  type StockOrderLineInput,
} from "@/lib/sheets"
import { calculateOrderLineGst, getEffectivePricing } from "@/lib/pricing"
import { generateInvoiceToken } from "@/lib/invoice-token"
import { sanitizeGstin } from "@/lib/gst-invoice"

export interface FinalizeOrderParams {
  paymentId: string
  sessionUserEmail: string
  orderDetails: any
  serverWalletApplied: number
  serverCouponId: string
  serverCouponCode: string
  serverCouponDiscountPercent: number
  serverCouponDiscountAmount: number
  paymentMethodLabel?: string
}

export async function finalizeVerifiedRazorpayOrder(params: FinalizeOrderParams): Promise<{
  orderId: string
  paymentId: string
  invoiceToken: string
  alreadyRecorded: boolean
}> {
  const {
    paymentId,
    sessionUserEmail,
    orderDetails,
    serverWalletApplied,
    serverCouponId,
    serverCouponCode,
    serverCouponDiscountPercent,
    serverCouponDiscountAmount,
    paymentMethodLabel = "Razorpay",
  } = params

  const existingOrder = await getOrderByPaymentId(paymentId)
  if (existingOrder) {
    return {
      orderId: existingOrder.orderId,
      paymentId,
      invoiceToken: generateInvoiceToken(paymentId),
      alreadyRecorded: true,
    }
  }

  const {
    userId,
    customerName,
    email,
    phoneNumber,
    billingAddress,
    shippingAddress,
    customerGstin: rawCustomerGstin,
    deliveryPincode,
    deliveryLatitude,
    deliveryLongitude,
    subtotal,
    shippingCharge,
    totalAmount,
    orderItems = [],
    productSummary,
    shippingProvider,
    shipmentActualWeight,
    shipmentChargeableWeight,
    shipmentDimensions,
  } = orderDetails || {}

  const customerGstin = sanitizeGstin(rawCustomerGstin)
  const orderId = await generateNextOrderId()

  if (serverWalletApplied > 0) {
    const dbUser = await getUserByEmail(sessionUserEmail)
    const walletCustomerId = dbUser?.userId || userId || sessionUserEmail.toLowerCase()
    await debitCustomerWallet({
      customerId: walletCustomerId,
      amount: serverWalletApplied,
      referenceId: paymentId,
      orderId,
      description: `Wallet applied on order ${orderId}`,
      idempotencyKey: `WTX-ORD-${paymentId}`,
    })
  }

  const lineItems: StockOrderLineInput[] = (Array.isArray(orderItems) ? orderItems : []).map((item: any) => ({
    productId: item.pid,
    name: item.name,
    quantity: Math.max(1, Number(item.qty) || 1),
    colorName: item.cname,
    colorId: item.cid,
    packId: item.packId,
    packQuantity: item.packQty ? Number(item.packQty) : undefined,
  }))

  const deductionResult = await deductStockForOrder({
    eventId: paymentId,
    orderId,
    paymentId,
    items: lineItems,
  })

  const catalogProducts = await getProducts(true)
  const structuredItems = lineItems.map((line) => {
    const matched =
      (line.productId
        ? catalogProducts.find((p) => p.productId === line.productId || p.id === line.productId)
        : undefined) ||
      (line.name
        ? catalogProducts.find((p) => p.name.trim().toLowerCase() === line.name!.trim().toLowerCase())
        : undefined)

    const matchedPack =
      matched && Array.isArray(matched.packOptions) && matched.packOptions.length > 0 && (line.packId || line.packQuantity)
        ? matched.packOptions.find((p) => p.id === line.packId) ??
          matched.packOptions.find((p) => p.quantity === line.packQuantity)
        : undefined
    const pricing = matched ? getEffectivePricing(matchedPack ?? matched) : null
    const itemGstRate = matchedPack?.gstRate ?? matched?.gstRate ?? 0
    const itemGst = pricing
      ? calculateOrderLineGst({
          unitSellingPrice: pricing.sellingPrice,
          quantity: line.quantity,
          gstRate: itemGstRate,
        })
      : null

    return {
      productId: matched?.productId || matched?.id || line.productId || "",
      name: matched?.name || line.name || "Product",
      description: matched?.shortDescription || matched?.description || "",
      hsn: matched?.hsn || "",
      imageUrl: matched?.primaryImage || matched?.imageUrl || matched?.additionalImages?.[0]?.url || "",
      colorName: line.colorName || "",
      colorId: line.colorId || "",
      packId: matchedPack?.id || line.packId || "",
      packLabel: matchedPack?.label || "",
      packQuantity: matchedPack?.quantity || line.packQuantity || 1,
      quantity: line.quantity,
      regularPrice: pricing ? pricing.regularPrice : undefined,
      discountPrice: pricing && pricing.hasDiscount ? pricing.sellingPrice : null,
      effectivePrice: pricing ? pricing.sellingPrice : undefined,
      gstRate: itemGstRate,
      cess: matchedPack?.cess ?? matched?.cess ?? 0,
      grossAmount: matchedPack?.grossAmount ?? matched?.grossAmount,
      discountAmount: matchedPack?.discountAmount ?? matched?.discountAmount,
      taxableValue: itemGst ? itemGst.taxableAmount : (matchedPack?.taxableValue ?? matched?.taxableValue),
      gstAmount: itemGst ? itemGst.gstAmount : (matchedPack?.gstAmount ?? matched?.gstAmount),
    }
  })

  await appendOrder({
    orderId,
    userId: userId || undefined,
    customerName: customerName || "Customer",
    email: email || sessionUserEmail,
    phoneNumber: phoneNumber || "",
    billingAddress: billingAddress || shippingAddress || "",
    shippingAddress: shippingAddress || "",
    customerGstin,
    items: structuredItems.length > 0 ? JSON.stringify(structuredItems) : (productSummary || "Razorpay Order"),
    product: productSummary || "Razorpay Order",
    subtotal: Number(subtotal) || 0,
    shippingCharge: Number(shippingCharge) || 0,
    discount: serverWalletApplied,
    totalAmount: Number(totalAmount) || 0,
    amount: Number(totalAmount) || 0,
    paymentMethod: paymentMethodLabel,
    paymentStatus: "Paid",
    orderStatus: "Accepted",
    paymentId,
    deliveryPincode: deliveryPincode || undefined,
    deliveryLatitude: typeof deliveryLatitude === "number" ? deliveryLatitude : null,
    deliveryLongitude: typeof deliveryLongitude === "number" ? deliveryLongitude : null,
    shippingProvider: shippingProvider || "Delhivery",
    shipmentActualWeight: shipmentActualWeight ? Number(shipmentActualWeight) : undefined,
    shipmentChargeableWeight: shipmentChargeableWeight ? Number(shipmentChargeableWeight) : undefined,
    shipmentDimensions: shipmentDimensions || undefined,
    ...(serverCouponCode
      ? {
          couponCode: serverCouponCode,
          couponDiscountPercent: serverCouponDiscountPercent,
          couponDiscountAmount: serverCouponDiscountAmount,
        }
      : {}),
  })

  if (serverCouponCode) {
    await withCouponLock(() =>
      confirmCouponRedemption({
        couponId: serverCouponId || undefined,
        couponCode: serverCouponCode,
        customerEmail: sessionUserEmail,
        orderId,
        discountPercentage: serverCouponDiscountPercent,
        discountAmount: serverCouponDiscountAmount,
      })
    ).catch((err) => console.error("Coupon redemption confirm error:", err))
  }

  await appendOrderStatusHistory({
    historyId: `HST-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    orderId,
    previousStatus: "Created",
    newStatus: "Accepted",
    changedAt: new Date().toISOString(),
    changedBy: email || sessionUserEmail,
    remarks: `Paid via ${paymentMethodLabel} (Payment ID: ${paymentId})`,
  }).catch(() => {})

  revalidatePath("/")
  revalidatePath("/products")
  revalidatePath("/shop")
  revalidatePath("/secure-product-manager/order-tracking")
  for (const updated of deductionResult.updatedProducts) {
    if (updated.handle) {
      revalidatePath(`/products/${updated.handle}`)
    }
  }

  const deductedProductIds = deductionResult.updatedProducts
    .map((u) => u.productId)
    .filter(Boolean)
  if (deductedProductIds.length > 0) {
    void import("@/lib/stock-alerts")
      .then(({ checkAndSendLowStockAlerts }) => checkAndSendLowStockAlerts(deductedProductIds))
      .catch(() => {})
  }

  try {
    const { sendOrderConfirmationEmail } = await import("@/lib/email")
    await sendOrderConfirmationEmail({
      to: email || sessionUserEmail,
      customerName: customerName || "Customer",
      orderId,
      product: productSummary || "Razorpay Order",
      amount: Number(totalAmount) || 0,
    })
  } catch (emailErr) {
    console.error("Failed to send Razorpay confirmation email:", emailErr)
  }

  if (userId) {
    await logUserActivity(
      userId,
      "PAYMENT_SUCCESS",
      `Payment successful via ${paymentMethodLabel} for order ${orderId} (₹${totalAmount})`
    ).catch(() => {})
  }

  return {
    orderId,
    paymentId,
    invoiceToken: generateInvoiceToken(paymentId),
    alreadyRecorded: false,
  }
}
