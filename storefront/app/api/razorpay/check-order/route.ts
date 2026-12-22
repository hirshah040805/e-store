import { NextResponse } from "next/server"
import Razorpay from "razorpay"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"

export async function GET(request: Request) {
  try {
    const authSession = await getServerSession(authOptions)
    if (!authSession?.user?.email) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const orderId = (searchParams.get("orderId") || "").trim()
    if (!orderId || !orderId.startsWith("order_")) {
      return NextResponse.json({ error: "Valid Razorpay orderId is required." }, { status: 400 })
    }

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID
    const keySecret = process.env.RAZORPAY_KEY_SECRET
    if (!keyId || !keySecret) {
      return NextResponse.json({ error: "Razorpay keys not configured." }, { status: 500 })
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret })
    const paymentsRes = await razorpay.orders.fetchPayments(orderId)
    const items = Array.isArray(paymentsRes?.items) ? paymentsRes.items : []

    const paidPayment = items.find(
      (p: any) => p && (p.status === "captured" || p.status === "authorized")
    )

    if (paidPayment?.id) {
      return NextResponse.json({
        paid: true,
        paymentId: paidPayment.id,
        status: paidPayment.status,
      })
    }

    return NextResponse.json({ paid: false })
  } catch (err) {
    console.error("[Razorpay Check Order] Error:", err)
    return NextResponse.json({ paid: false }, { status: 200 })
  }
}
