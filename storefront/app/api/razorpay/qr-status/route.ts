import { NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { createRazorpayClient } from "@/lib/razorpay"
import { finalizeVerifiedRazorpayOrder } from "@/lib/razorpay-order-fulfillment"
import { releaseCouponRedemption, withCouponLock } from "@/lib/sheets"

export async function POST(request: Request) {
  try {
    const authSession = await getServerSession(authOptions)
    if (!authSession?.user?.email) {
      return NextResponse.json(
        { error: "Authentication required. Please log in." },
        { status: 401 }
      )
    }

    const body = await request.json().catch(() => ({}))
    const { qrId, razorpayOrderId, orderDetails } = body || {}

    if (!qrId || !razorpayOrderId) {
      return NextResponse.json(
        { error: "Missing QR code or order reference." },
        { status: 400 }
      )
    }

    const { client: rzp } = createRazorpayClient()
    const [qr, qrPayments, rzpOrder, orderPayments] = await Promise.all([
      rzp.qrCode.fetch(qrId),
      rzp.qrCode.fetchAllPayments(qrId, { count: 10 }).catch(() => ({ items: [] })),
      rzp.orders.fetch(razorpayOrderId),
      rzp.orders.fetchPayments(razorpayOrderId).catch(() => ({ items: [] })),
    ])

    const combinedMap = new Map<string, any>()
    for (const p of [
      ...(Array.isArray(qrPayments?.items) ? qrPayments.items : []),
      ...(Array.isArray(orderPayments?.items) ? orderPayments.items : []),
    ]) {
      if (p?.id) combinedMap.set(p.id, p)
    }
    const paymentsList = Array.from(combinedMap.values())

    // Capture if any payment is authorized
    for (const p of paymentsList) {
      if (p.status === "authorized") {
        await rzp.payments.capture(p.id, p.amount, p.currency || "INR").catch(() => null)
      }
    }

    // Re-check captured payment
    let refreshedPayments = paymentsList
    if (paymentsList.some((p) => p.status === "authorized")) {
      const [reQr, reOrd] = await Promise.all([
        rzp.qrCode.fetchAllPayments(qrId, { count: 10 }).catch(() => ({ items: [] })),
        rzp.orders.fetchPayments(razorpayOrderId).catch(() => ({ items: [] })),
      ])
      const reMap = new Map<string, any>()
      for (const p of [
        ...(Array.isArray(reQr?.items) ? reQr.items : []),
        ...(Array.isArray(reOrd?.items) ? reOrd.items : []),
      ]) {
        if (p?.id) reMap.set(p.id, p)
      }
      refreshedPayments = Array.from(reMap.values())
    }

    const capturedPayment = refreshedPayments.find((p) => p.status === "captured")

    if (capturedPayment) {
      const expectedPaise = Number(qr.payment_amount || rzpOrder.amount || 0)
      if (Number(capturedPayment.amount) < expectedPaise) {
        return NextResponse.json(
          { status: "failed", error: "Paid amount does not match the order total." },
          { status: 400 }
        )
      }

      const notes = (rzpOrder?.notes as any) || {}
      const noteWallet = Number(notes.walletApplied || 0)
      const serverWalletApplied =
        Number.isFinite(noteWallet) && noteWallet > 0 ? Math.round(noteWallet * 100) / 100 : 0

      const result = await finalizeVerifiedRazorpayOrder({
        paymentId: capturedPayment.id,
        sessionUserEmail: authSession.user.email,
        orderDetails,
        serverWalletApplied,
        serverCouponId: String(notes.couponId || "").trim(),
        serverCouponCode: String(notes.couponCode || "").trim().toUpperCase(),
        serverCouponDiscountPercent: Number(notes.couponDiscountPercent) || 0,
        serverCouponDiscountAmount: Number(notes.couponDiscountAmount) || 0,
        paymentMethodLabel: "Razorpay UPI QR",
      })

      return NextResponse.json({
        status: "paid",
        success: true,
        orderId: result.orderId,
        paymentId: result.paymentId,
        invoiceToken: result.invoiceToken,
      })
    }

    const failedPayment = refreshedPayments.find((p) => p.status === "failed")
    if (failedPayment) {
      return NextResponse.json({
        status: "failed",
        error: failedPayment.error_description || "UPI payment failed. Please try again.",
      })
    }

    const hasReceivedPaymentOnQrOrOrder =
      Number((qr as any).payments_count_received || 0) > 0 ||
      Number((qr as any).payments_amount_received || 0) > 0 ||
      rzpOrder.status === "paid"

    const nowSec = Math.floor(Date.now() / 1000)
    if (!hasReceivedPaymentOnQrOrOrder && (qr.status === "closed" || (qr.close_by && nowSec > Number(qr.close_by)))) {
      const notes = (rzpOrder?.notes as any) || {}
      if (notes.couponCode) {
        await withCouponLock(() =>
          releaseCouponRedemption({
            couponCode: String(notes.couponCode),
            customerEmail: authSession.user!.email!,
            orderId: razorpayOrderId,
          })
        ).catch(() => {})
      }
      return NextResponse.json({
        status: "expired",
        error: "This UPI QR code has expired. Please generate a new QR code to complete payment.",
      })
    }

    return NextResponse.json({
      status: "pending",
      qrStatus: qr.status,
    })
  } catch (err: any) {
    console.error("[Razorpay][qr-status] Error checking QR payment status:", err?.message || err)
    return NextResponse.json(
      { error: "Unable to verify UPI QR payment status. Please try again." },
      { status: 500 }
    )
  }
}
