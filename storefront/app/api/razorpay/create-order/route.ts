import { NextResponse } from "next/server"
import { z } from "zod"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { createRazorpayClient, getRazorpayConfig } from "@/lib/razorpay"
import { calculateOrderLineGst, getEffectivePricing } from "@/lib/pricing"
import { CHECKOUT_PHONE_REGEX, stripEmoji } from "@/lib/sanitize"
import {
  calculateDelhiveryShippingRate,
  isValidPincode,
} from "@/lib/delhivery"
import { isEligibleForFreeShipping, isPulseOnlyOrder } from "@/lib/shipping"
import {
  appendOrder,
  appendOrderStatusHistory,
  deductStockForOrder,
  debitCustomerWallet,
  getCouponByCode,
  getCouponRecipients,
  getCouponRedemptions,
  getCustomerWalletSummary,
  getProducts,
  logUserActivity,
  releaseCouponRedemption,
  reserveCouponRedemption,
  withCouponLock,
} from "@/lib/sheets"
import {
  calculateCouponDiscount,
  normalizeCouponCode,
  validateCouponForCustomer,
} from "@/lib/coupons"
import { generateInvoiceToken } from "@/lib/invoice-token"
import { isValidGstin, sanitizeGstin } from "@/lib/gst-invoice"
import { MAX_ORDER_QTY_MESSAGE, MAX_ORDER_QTY_PER_PRODUCT } from "@/lib/order-limits"

const razorpayOrderSchema = z.object({
  customerName: z.string().min(1).transform(stripEmoji),
  email: z.string().email(),
  deliveryPincode: z.string().trim().min(6).max(6),
  shippingAddress: z.string().optional(),
  customerGstin: z.string().optional(),
  phoneNumber: z
    .string()
    .trim()
    .regex(CHECKOUT_PHONE_REGEX, "Please enter a valid 10-digit phone number."),
  items: z.array(
    z.object({
      handle: z.string().min(1),
      productId: z.string().optional(),
      name: z.string().min(1).transform(stripEmoji),
      quantity: z.number().int().positive().max(MAX_ORDER_QTY_PER_PRODUCT, MAX_ORDER_QTY_MESSAGE),
      selectedColor: z
        .object({
          id: z.string().optional(),
          name: z.string(),
          hex: z.string().optional(),
        })
        .nullable()
        .optional(),
      selectedPack: z
        .object({
          id: z.string(),
          quantity: z.number().int().min(1),
          label: z.string(),
        })
        .nullable()
        .optional(),
    })
  ).min(1, "Cart is empty"),
  expectedTotal: z.number().min(0).optional(),
  checkoutSource: z.enum(["direct", "cart"]).optional().default("cart"),
  useWallet: z.boolean().optional().default(false),
  walletAmountRequested: z.number().min(0).optional(),
  couponCode: z.string().trim().optional(),
})

export async function POST(request: Request) {
  try {
    const authSession = await getServerSession(authOptions)
    if (!authSession?.user?.email) {
      return NextResponse.json(
        { error: "Authentication required to checkout. Please log in to your CLASPO account." },
        { status: 401 }
      )
    }

    const rzpConfig = getRazorpayConfig()
    if (!rzpConfig.configured) {
      console.error("[Razorpay][create-order] Missing or placeholder Razorpay API credentials.")
      return NextResponse.json(
        { error: "Razorpay payment gateway is not configured on this server." },
        { status: 503 }
      )
    }
    const keyId = rzpConfig.keyId

    const body = await request.json()
    const parsed = razorpayOrderSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request data" },
        { status: 400 }
      )
    }

    const {
      customerName,
      deliveryPincode,
      shippingAddress,
      customerGstin: rawCustomerGstin,
      phoneNumber,
      items,
      expectedTotal,
      checkoutSource,
      useWallet,
      walletAmountRequested,
      couponCode: rawCouponCode,
    } = parsed.data

    const customerGstin = sanitizeGstin(rawCustomerGstin)
    if (customerGstin && !isValidGstin(customerGstin)) {
      return NextResponse.json(
        { error: "Please enter a valid 15-character GSTIN (e.g. 24ABCDE1234F1Z5)." },
        { status: 400 }
      )
    }

    if (checkoutSource === "direct" && items.length !== 1) {
      return NextResponse.json(
        { error: "Direct checkout must contain exactly one product." },
        { status: 400 }
      )
    }

    const verifiedEmail = authSession.user.email.toLowerCase()

    if (!isValidPincode(deliveryPincode)) {
      return NextResponse.json(
        { error: "Please enter a valid 6-digit delivery PIN code." },
        { status: 400 }
      )
    }

    const { getProducts, getUserByEmail, invalidateProductsCache, generateNextOrderId } = await import("@/lib/sheets")
    const dbUser = await getUserByEmail(verifiedEmail).catch(() => null)
    const verifiedUserId = dbUser?.userId || (authSession.user as any).id || `usr_${verifiedEmail}`

    invalidateProductsCache()
    const allProducts = await getProducts(true)

    let serverTaxableAmount = 0
    let serverGstAmount = 0
    let serverAmount = 0
    const productSummaryParts: string[] = []
    const resolvedOrderItems: Array<{ pid: string; name: string; qty: number; cid?: string; cname?: string; packId?: string; packQty?: number }> = []
    const cumulativeProductQty = new Map<string, number>()
    const itemsForShipping: Array<{ product: (typeof allProducts)[0]; quantity: number }> = []

    for (const item of items) {
      const product =
        (item.productId
          ? allProducts.find((p) => p.productId === item.productId || p.id === item.productId)
          : undefined) ||
        allProducts.find(
          (p) =>
            p.id === item.handle ||
            p.productId === item.handle ||
            p.handle === item.handle ||
            p.slug === item.handle
        )

      if (!product) {
        return NextResponse.json(
          { error: `Product "${item.name}" is no longer available.` },
          { status: 400 }
        )
      }
      if (product.status === "Inactive") {
        return NextResponse.json(
          { error: `"${product.name}" is currently unavailable.` },
          { status: 400 }
        )
      }
      const availableStock = product.stock ?? (product.inStock ? 100 : 0)
      if (!product.inStock || availableStock <= 0) {
        return NextResponse.json(
          { error: `"${product.name}" is currently out of stock.` },
          { status: 400 }
        )
      }

      const productColors = Array.isArray(product.colors) ? product.colors : []
      let resolvedColorName = ""
      let effectiveStock = availableStock

      if (productColors.length > 0) {
        if (!item.selectedColor?.name) {
          return NextResponse.json(
            { error: `Please select an available colour for "${product.name}".` },
            { status: 400 }
          )
        }
        const matchedColor = productColors.find(
          (c) =>
            (item.selectedColor?.id && c.id === item.selectedColor.id) ||
            c.name.trim().toLowerCase() === item.selectedColor!.name.trim().toLowerCase()
        )
        if (
          !matchedColor ||
          matchedColor.available === false ||
          (matchedColor.stock != null && matchedColor.stock <= 0)
        ) {
          return NextResponse.json(
            { error: `The selected colour "${item.selectedColor.name}" for "${product.name}" is no longer available.` },
            { status: 400 }
          )
        }
        resolvedColorName = matchedColor.name
        if (matchedColor.stock != null) {
          effectiveStock = Math.min(availableStock, matchedColor.stock)
        }
      }

      // Validate Pack Option if configured on product
      const productPacks = Array.isArray(product.packOptions) ? product.packOptions : []
      let resolvedPackLabel = ""
      let resolvedPackId = ""
      let resolvedPackQty = 0
      let pricingSource: { price: number; discountPrice?: number | null } = product
      let lineGstRate = product.gstRate ?? 0
      let productForShipping = product

      if (productPacks.length > 0) {
        if (!item.selectedPack) {
          return NextResponse.json(
            { error: `Please select a pack quantity for "${product.name}".` },
            { status: 400 }
          )
        }
        const matchedPack = productPacks.find(
          (p) => p.id === item.selectedPack!.id || p.quantity === item.selectedPack!.quantity
        )
        if (
          !matchedPack ||
          matchedPack.available === false ||
          (matchedPack.stock != null && matchedPack.stock <= 0)
        ) {
          return NextResponse.json(
            { error: `The selected pack "${item.selectedPack.label}" for "${product.name}" is no longer available.` },
            { status: 400 }
          )
        }
        resolvedPackLabel = matchedPack.label
        resolvedPackId = matchedPack.id
        resolvedPackQty = matchedPack.quantity
        pricingSource = matchedPack
        lineGstRate = matchedPack.gstRate ?? product.gstRate ?? 0
        productForShipping = {
          ...product,
          price: matchedPack.price,
          discountPrice: matchedPack.discountPrice ?? null,
          length: matchedPack.length ?? product.length,
          width: matchedPack.width ?? product.width,
          height: matchedPack.height ?? product.height,
          actualWeight: matchedPack.actualWeight ?? product.actualWeight,
          weightUnit: matchedPack.weightUnit ?? product.weightUnit,
        }
        if (matchedPack.stock != null) {
          effectiveStock = Math.min(effectiveStock, matchedPack.stock)
        }
      }

      const resolvedPid = product.productId || product.id
      const nextCumulativeQty = (cumulativeProductQty.get(resolvedPid) || 0) + item.quantity
      cumulativeProductQty.set(resolvedPid, nextCumulativeQty)

      if (nextCumulativeQty > MAX_ORDER_QTY_PER_PRODUCT) {
        return NextResponse.json(
          { error: MAX_ORDER_QTY_MESSAGE },
          { status: 400 }
        )
      }

      if (nextCumulativeQty > availableStock) {
        return NextResponse.json(
          { error: `Only ${availableStock} unit(s) of "${product.name}" are available in stock.` },
          { status: 400 }
        )
      }

      if (item.quantity > effectiveStock) {
        return NextResponse.json(
          { error: `Only ${effectiveStock} unit(s) of "${product.name}"${resolvedPackLabel ? ` (${resolvedPackLabel})` : ""}${resolvedColorName ? ` (${resolvedColorName})` : ""} are available in stock.` },
          { status: 400 }
        )
      }

      const { sellingPrice } = getEffectivePricing(pricingSource)
      if (sellingPrice <= 0) {
        return NextResponse.json(
          { error: `"${product.name}" does not have a valid online price.` },
          { status: 400 }
        )
      }

      const lineGst = calculateOrderLineGst({
        unitSellingPrice: sellingPrice,
        quantity: item.quantity,
        gstRate: lineGstRate,
      })
      serverTaxableAmount = Math.round((serverTaxableAmount + lineGst.taxableAmount) * 100) / 100
      serverGstAmount = Math.round((serverGstAmount + lineGst.gstAmount) * 100) / 100
      serverAmount = Math.round((serverAmount + lineGst.finalProductAmount) * 100) / 100
      const variantDetails = [resolvedPackLabel, resolvedColorName].filter(Boolean).join(", ")
      productSummaryParts.push(
        `${product.name}${variantDetails ? ` (${variantDetails})` : ""} x${item.quantity}`
      )
      resolvedOrderItems.push({
        pid: resolvedPid,
        name: `${product.name}${resolvedPackLabel ? ` - ${resolvedPackLabel}` : ""}`,
        qty: item.quantity,
        ...(resolvedColorName ? { cname: resolvedColorName } : {}),
        ...(resolvedPackId ? { packId: resolvedPackId, packQty: resolvedPackQty } : {}),
      })
      itemsForShipping.push({
        product: productForShipping,
        quantity: item.quantity,
      })
    }

    if (serverAmount <= 0) {
      return NextResponse.json({ error: "Invalid order amount" }, { status: 400 })
    }

    const shippingCalc = await calculateDelhiveryShippingRate({
      destinationPincode: deliveryPincode,
      items: itemsForShipping,
    })

    if (!shippingCalc.success) {
      return NextResponse.json(
        {
          error: shippingCalc.error || "Unable to calculate shipping charges for your PIN code.",
        },
        { status: 422 }
      )
    }

    let appliedCoupon: {
      couponId: string
      couponCode: string
      discountPercentage: number
      discountAmount: number
    } | null = null

    let discountedSubtotal = serverAmount
    if (rawCouponCode) {
      const cleanCode = normalizeCouponCode(rawCouponCode)
      const couponCheck = await withCouponLock(async () => {
        const coupon = await getCouponByCode(cleanCode)
        const [redemptions, recipients] = coupon
          ? await Promise.all([
              getCouponRedemptions({
                couponId: coupon.couponId,
                customerEmail: verifiedEmail,
              }),
              coupon.distributionType === "Personal"
                ? getCouponRecipients({
                    couponId: coupon.couponId,
                    customerEmail: verifiedEmail,
                  })
                : Promise.resolve([]),
            ])
          : [[], []]
        const validation = validateCouponForCustomer({
          coupon,
          customerEmail: verifiedEmail,
          redemptions,
          recipients,
        })
        if (!validation.valid) {
          return { ok: false as const, error: validation.error, code: validation.code }
        }
        const calc = calculateCouponDiscount(serverAmount, validation.coupon.discountPercentage)
        return {
          ok: true as const,
          coupon: validation.coupon,
          discountAmount: calc.discountAmount,
          discountedSubtotal: calc.discountedSubtotal,
        }
      })

      if (!couponCheck.ok) {
        return NextResponse.json(
          { error: couponCheck.error, code: couponCheck.code },
          { status: 400 }
        )
      }

      appliedCoupon = {
        couponId: couponCheck.coupon.couponId,
        couponCode: couponCheck.coupon.couponCode,
        discountPercentage: couponCheck.coupon.discountPercentage,
        discountAmount: couponCheck.discountAmount,
      }
      discountedSubtotal = couponCheck.discountedSubtotal
    }

    const isFree =
      isEligibleForFreeShipping(discountedSubtotal) || isPulseOnlyOrder(itemsForShipping)
    const shippingAmount = isFree ? 0 : (shippingCalc.shippingCharge ?? 0)
    const grossTotalInr = Math.round((discountedSubtotal + shippingAmount) * 100) / 100

    let walletApplied = 0
    if (useWallet) {
      const walletSummary = await getCustomerWalletSummary(verifiedUserId || verifiedEmail)
      const cap =
        walletAmountRequested != null && walletAmountRequested > 0
          ? Math.min(walletAmountRequested, walletSummary.availableBalance, grossTotalInr)
          : Math.min(walletSummary.availableBalance, grossTotalInr)
      walletApplied = Math.max(0, Math.round(cap * 100) / 100)
    }

    const totalAmountInr = Math.max(0, Math.round((grossTotalInr - walletApplied) * 100) / 100)

    if (
      expectedTotal != null &&
      Math.round(expectedTotal * 100) !== Math.round(totalAmountInr * 100)
    ) {
      return NextResponse.json(
        {
          error: "Product prices, wallet balance, or shipping charges have updated. Please review the updated total before paying.",
          code: "PRICE_CHANGED",
          serverTotal: totalAmountInr,
        },
        { status: 409 }
      )
    }

    // If CLASPO Wallet covers 100% of the order (payable = ₹0), complete directly
    if (totalAmountInr === 0 && walletApplied > 0) {
      const orderId = await generateNextOrderId()
      const walletPayId = `WALLET-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`

      if (appliedCoupon) {
        const reserveRes = await withCouponLock(() =>
          reserveCouponRedemption({
            couponId: appliedCoupon!.couponId,
            couponCode: appliedCoupon!.couponCode,
            customerEmail: verifiedEmail,
            orderId,
            discountPercentage: appliedCoupon!.discountPercentage,
            discountAmount: appliedCoupon!.discountAmount,
            markUsedImmediately: true,
          })
        )
        if (!reserveRes.ok) {
          return NextResponse.json({ error: reserveRes.error }, { status: 400 })
        }
      }

      await debitCustomerWallet({
        customerId: verifiedUserId || verifiedEmail,
        amount: walletApplied,
        referenceId: walletPayId,
        orderId,
        description: `Wallet payment for order ${orderId}`,
        idempotencyKey: `WTX-ORD-${walletPayId}`,
      })

      await deductStockForOrder({
        eventId: walletPayId,
        orderId,
        paymentId: walletPayId,
        items: resolvedOrderItems.map((item) => ({
          productId: item.pid,
          name: item.name,
          quantity: item.qty,
          colorName: item.cname,
          packId: item.packId,
          packQuantity: item.packQty,
        })),
      })

      const catalogProducts = await getProducts(true)
      const structuredItems = resolvedOrderItems.map((line) => {
        const matched = catalogProducts.find((p) => p.productId === line.pid || p.id === line.pid)
        const matchedPack =
          matched && Array.isArray(matched.packOptions) && line.packId
            ? matched.packOptions.find((p) => p.id === line.packId)
            : undefined
        const pricing = matched ? getEffectivePricing(matchedPack ?? matched) : null
        const itemGstRate = matchedPack?.gstRate ?? matched?.gstRate ?? 0
        const itemGst = pricing
          ? calculateOrderLineGst({
              unitSellingPrice: pricing.sellingPrice,
              quantity: line.qty,
              gstRate: itemGstRate,
            })
          : null
        return {
          productId: matched?.productId || matched?.id || line.pid || "",
          name: matched?.name || line.name || "Product",
          description: matched?.shortDescription || matched?.description || "",
          hsn: matched?.hsn || "",
          imageUrl: matched?.primaryImage || matched?.imageUrl || "",
          colorName: line.cname || "",
          packId: matchedPack?.id || line.packId || "",
          packLabel: matchedPack?.label || "",
          packQuantity: matchedPack?.quantity || line.packQty || 1,
          quantity: line.qty,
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
        userId: verifiedUserId || undefined,
        customerName,
        email: verifiedEmail,
        phoneNumber: phoneNumber || "",
        shippingAddress: shippingAddress || "",
        customerGstin,
        items: JSON.stringify(structuredItems),
        product: productSummaryParts.join(", ").substring(0, 500),
        subtotal: serverAmount,
        shippingCharge: shippingAmount,
        discount: walletApplied,
        totalAmount: 0,
        amount: 0,
        paymentMethod: "CLASPO Wallet",
        paymentStatus: "Paid",
        orderStatus: "Accepted",
        paymentId: walletPayId,
        deliveryPincode,
        shippingProvider: shippingCalc.shippingProvider || "Delhivery",
        shipmentActualWeight: shippingCalc.actualWeightGrams,
        shipmentChargeableWeight: shippingCalc.chargeableWeightGrams,
        shipmentDimensions: shippingCalc.dimensions
          ? `${shippingCalc.dimensions.length}x${shippingCalc.dimensions.width}x${shippingCalc.dimensions.height} cm`
          : undefined,
        ...(appliedCoupon
          ? {
              couponCode: appliedCoupon.couponCode,
              couponDiscountPercent: appliedCoupon.discountPercentage,
              couponDiscountAmount: appliedCoupon.discountAmount,
            }
          : {}),
      })

      await appendOrderStatusHistory({
        historyId: `HST-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        orderId,
        previousStatus: "Created",
        newStatus: "Accepted",
        changedAt: new Date().toISOString(),
        changedBy: verifiedEmail,
        remarks: `Paid in full via CLASPO Wallet (₹${walletApplied})`,
      }).catch(() => {})

      if (verifiedUserId) {
        await logUserActivity(
          verifiedUserId,
          "PAYMENT_SUCCESS",
          `Order ${orderId} paid in full via CLASPO Wallet (₹${walletApplied})`
        ).catch(() => {})
      }

      const invoiceToken = generateInvoiceToken(walletPayId)
      return NextResponse.json({
        paidByWallet: true,
        orderId,
        paymentId: walletPayId,
        invoiceToken,
        walletApplied,
      })
    }

    const { client: razorpay, config: activeConfig } = createRazorpayClient()

    const receipt = `rcpt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`
    const amountInPaise = Math.round(totalAmountInr * 100)

    const order = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt,
      payment_capture: true,
      notes: {
        userId: verifiedUserId,
        customerName,
        email: verifiedEmail,
        deliveryPincode,
        subtotal: serverAmount.toString(),
        shippingCharge: shippingAmount.toString(),
        walletApplied: walletApplied.toString(),
        ...(customerGstin ? { customerGstin } : {}),
        ...(appliedCoupon
          ? {
              couponId: appliedCoupon.couponId,
              couponCode: appliedCoupon.couponCode,
              couponDiscountPercent: appliedCoupon.discountPercentage.toString(),
              couponDiscountAmount: appliedCoupon.discountAmount.toString(),
            }
          : {}),
      },
    })

    if (appliedCoupon) {
      const reserveRes = await withCouponLock(() =>
        reserveCouponRedemption({
          couponId: appliedCoupon!.couponId,
          couponCode: appliedCoupon!.couponCode,
          customerEmail: verifiedEmail,
          orderId: order.id,
          discountPercentage: appliedCoupon!.discountPercentage,
          discountAmount: appliedCoupon!.discountAmount,
          markUsedImmediately: false,
        })
      )
      if (!reserveRes.ok) {
        return NextResponse.json({ error: reserveRes.error }, { status: 400 })
      }
    }

    let qrCodePayload: {
      id: string
      imageUrl: string
      closeBy: number
      amount: number
      status: string
    } | null = null

    try {
      const closeBy = Math.floor(Date.now() / 1000) + 15 * 60 // 15 minutes
      const qr = await razorpay.qrCode.create({
        type: "upi_qr",
        name: "CLASPO Store",
        usage: "single_use",
        fixed_amount: true,
        payment_amount: amountInPaise,
        description: `CLASPO Order ${order.id}`.slice(0, 255),
        close_by: closeBy,
        notes: {
          razorpayOrderId: order.id,
          userId: verifiedUserId,
          email: verifiedEmail,
        },
      })

      if (!qr?.image_url) {
        throw new Error("Razorpay QR Code API did not return a QR image URL.")
      }

      qrCodePayload = {
        id: qr.id,
        imageUrl: qr.image_url,
        closeBy: Number(qr.close_by) || closeBy,
        amount: Number(qr.payment_amount) || amountInPaise,
        status: qr.status || "active",
      }
    } catch (qrErr: any) {
      const qrStatus = qrErr?.statusCode || qrErr?.response?.status || 502
      const qrDesc =
        qrErr?.error?.description ||
        qrErr?.message ||
        "Razorpay UPI QR generation failed."
      console.error(
        `[Razorpay][create-order][QR] Failed to generate UPI QR (mode=${activeConfig.mode}, status=${qrStatus}): ${qrDesc}`
      )
      if (appliedCoupon) {
        await withCouponLock(() =>
          releaseCouponRedemption({
            couponCode: appliedCoupon!.couponCode,
            customerEmail: verifiedEmail,
            orderId: order.id,
          })
        ).catch(() => {})
      }
      const isFeatureDisabled = /not enabled|not activated|unauthorized|feature/i.test(qrDesc)
      return NextResponse.json(
        {
          error: isFeatureDisabled
            ? "UPI QR Code payments are not yet activated on this Razorpay merchant account. Please enable QR Codes in Razorpay Dashboard."
            : `Could not generate UPI QR Code: ${qrDesc}`,
          code: isFeatureDisabled ? "QR_NOT_ACTIVATED" : "QR_GENERATION_FAILED",
        },
        { status: qrStatus >= 400 && qrStatus < 500 ? qrStatus : 502 }
      )
    }

    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
      qrCode: qrCodePayload,
      customerDetails: {
        name: customerName,
        email: verifiedEmail,
        phone: phoneNumber || "",
      },
      orderDetails: {
        userId: verifiedUserId,
        customerName,
        email: verifiedEmail,
        phoneNumber: phoneNumber || "",
        shippingAddress: shippingAddress || "",
        customerGstin,
        deliveryPincode,
        subtotal: serverAmount,
        shippingCharge: shippingAmount,
        walletApplied,
        totalAmount: totalAmountInr,
        ...(appliedCoupon
          ? {
              couponCode: appliedCoupon.couponCode,
              couponDiscountPercent: appliedCoupon.discountPercentage,
              couponDiscountAmount: appliedCoupon.discountAmount,
            }
          : {}),
        orderItems: resolvedOrderItems,
        productSummary: productSummaryParts.join(", ").substring(0, 500),
        shippingProvider: shippingCalc.shippingProvider || "Delhivery",
        shipmentActualWeight: shippingCalc.actualWeightGrams,
        shipmentChargeableWeight: shippingCalc.chargeableWeightGrams,
        shipmentDimensions: shippingCalc.dimensions
          ? `${shippingCalc.dimensions.length}x${shippingCalc.dimensions.width}x${shippingCalc.dimensions.height} cm`
          : undefined,
      },
    })
  } catch (err: any) {
    const statusCode = err?.statusCode || err?.response?.status || 500
    const rzpErrCode = err?.error?.code || ""
    const rzpErrDesc = err?.error?.description || err?.message || "Failed to initialize Razorpay checkout session."
    console.error(
      `[Razorpay][create-order] Error (status=${statusCode}, code=${rzpErrCode || "none"}): ${rzpErrDesc}`
    )
    const userMessage =
      statusCode === 401
        ? "Payment gateway authentication failed. Please contact support."
        : rzpErrDesc
    return NextResponse.json(
      { error: userMessage },
      { status: statusCode >= 400 && statusCode < 500 ? statusCode : 500 }
    )
  }
}
