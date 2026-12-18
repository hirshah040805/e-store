import { NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import {
  createRazorpayClient,
  getRazorpayConfig,
  verifyRazorpayPaymentSignature,
} from "@/lib/razorpay"
import { getOrderByPaymentId } from "@/lib/sheets"
import { finalizeVerifiedRazorpayOrder } from "@/lib/razorpay-order-fulfillment"
import { generateInvoiceToken } from "@/lib/invoice-token"
import { isValidGstin, sanitizeGstin } from "@/lib/gst-invoice"
import { CHECKOUT_PHONE_REGEX } from "@/lib/sanitize"

export async function POST(request: Request) {
  try {
    const authSession = await getServerSession(authOptions)
    if (!authSession?.user?.email) {
      return NextResponse.json(
        { error: "Authentication required. Please log in to complete payment." },
        { status: 401 }
      )
    }

    const rzpConfig = getRazorpayConfig()
    if (!rzpConfig.configured) {
      console.error("[Razorpay][verify-payment] Razorpay credentials are not configured.")
      return NextResponse.json({ error: "Razorpay secret key not configured" }, { status: 500 })
    }

    const body = await request.json()
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      orderDetails,
    } = body

    if (!razorpay_order_id || !razorpay_payment_id) {
      return NextResponse.json(
        { error: "Missing required Razorpay payment confirmation fields" },
        { status: 400 }
      )
    }

    // ── Cryptographic Signature Verification (or Server-to-Server Fetch Fallback) ──
    if (razorpay_signature) {
      if (
        !verifyRazorpayPaymentSignature(
          razorpay_order_id,
          razorpay_payment_id,
          razorpay_signature,
          rzpConfig.keySecret
        )
      ) {
        console.error("[Razorpay][verify-payment] Signature verification failed.")
        return NextResponse.json(
          { error: "Payment verification failed: Signature mismatch." },
          { status: 400 }
        )
      }
    } else {
      const { client: razorpay } = createRazorpayClient()
      const fetchedPayment = await razorpay.payments.fetch(razorpay_payment_id).catch(() => null)
      if (
        !fetchedPayment ||
        fetchedPayment.order_id !== razorpay_order_id ||
        (fetchedPayment.status !== "captured" && fetchedPayment.status !== "authorized")
      ) {
        return NextResponse.json(
          { error: "Payment verification failed: Payment not captured for this order." },
          { status: 400 }
        )
      }
    }

    // ── Idempotency Check ────────────────────────────────────────────────────
    const existingOrder = await getOrderByPaymentId(razorpay_payment_id)
    if (existingOrder) {
      const invoiceToken = generateInvoiceToken(razorpay_payment_id)
      return NextResponse.json({
        success: true,
        orderId: existingOrder.orderId,
        paymentId: razorpay_payment_id,
        invoiceToken,
      })
    }

    const {
      phoneNumber,
      customerGstin: rawCustomerGstin,
    } = orderDetails || {}

    const cleanPhoneNumber = String(phoneNumber || "").trim()
    if (!CHECKOUT_PHONE_REGEX.test(cleanPhoneNumber)) {
      return NextResponse.json(
        { error: "Please enter a valid 10-digit phone number." },
        { status: 400 }
      )
    }

    const customerGstin = sanitizeGstin(rawCustomerGstin)
    if (customerGstin && !isValidGstin(customerGstin)) {
      return NextResponse.json(
        { error: "Please enter a valid 15-character GSTIN (e.g. 24ABCDE1234F1Z5)." },
        { status: 400 }
      )
    }

    // Verify payment status & order notes from Razorpay's server-side API (never trust client values)
    let serverWalletApplied = 0
    let serverCouponId = ""
    let serverCouponCode = ""
    let serverCouponDiscountPercent = 0
    let serverCouponDiscountAmount = 0
    try {
      const { client: rzp } = createRazorpayClient()
      const [rzpOrder, rzpPayment] = await Promise.all([
        rzp.orders.fetch(razorpay_order_id),
        rzp.payments.fetch(razorpay_payment_id),
      ])

      if (rzpPayment.order_id && rzpPayment.order_id !== razorpay_order_id) {
        console.error("[Razorpay][verify-payment] Payment order_id mismatch.")
        return NextResponse.json(
          { error: "Payment verification failed: Order mismatch." },
          { status: 400 }
        )
      }

      if (rzpPayment.status === "authorized") {
        await rzp.payments.capture(
          razorpay_payment_id,
          rzpPayment.amount,
          rzpPayment.currency || "INR"
        )
      } else if (rzpPayment.status === "failed") {
        return NextResponse.json(
          { error: rzpPayment.error_description || "Payment failed. No amount was charged." },
          { status: 400 }
        )
      } else if (rzpPayment.status !== "captured") {
        return NextResponse.json(
          { error: "Payment is still pending confirmation. Please wait a moment and check your orders." },
          { status: 409 }
        )
      }

      if (Number(rzpPayment.amount) !== Number(rzpOrder.amount)) {
        console.error("[Razorpay][verify-payment] Captured amount does not match order amount.")
        return NextResponse.json(
          { error: "Payment amount verification failed." },
          { status: 400 }
        )
      }

      const notes = (rzpOrder?.notes as any) || {}
      const noteWallet = Number(notes.walletApplied || 0)
      if (Number.isFinite(noteWallet) && noteWallet > 0) {
        serverWalletApplied = Math.round(noteWallet * 100) / 100
      }
      if (notes.couponCode) {
        serverCouponId = String(notes.couponId || "").trim()
        serverCouponCode = String(notes.couponCode || "").trim().toUpperCase()
        serverCouponDiscountPercent = Number(notes.couponDiscountPercent) || 0
        serverCouponDiscountAmount = Number(notes.couponDiscountAmount) || 0
      }
    } catch (rzpErr: any) {
      console.error("[Razorpay][verify-payment] Failed to verify payment with Razorpay API:", rzpErr?.message || rzpErr)
      return NextResponse.json(
        { error: "Unable to confirm payment status with Razorpay. Please try again." },
        { status: 502 }
      )
    }

    const result = await finalizeVerifiedRazorpayOrder({
      paymentId: razorpay_payment_id,
      sessionUserEmail: authSession.user.email,
      orderDetails,
      serverWalletApplied,
      serverCouponId,
      serverCouponCode,
      serverCouponDiscountPercent,
      serverCouponDiscountAmount,
      paymentMethodLabel: "Razorpay UPI",
    })

    return NextResponse.json({
      success: true,
      orderId: result.orderId,
      paymentId: result.paymentId,
      invoiceToken: result.invoiceToken,
    })
  } catch (err: any) {
    console.error("Razorpay verify-payment error:", err)
    return NextResponse.json(
      { error: err?.message || "Internal server error verifying Razorpay payment." },
      { status: 500 }
    )
  }
}
