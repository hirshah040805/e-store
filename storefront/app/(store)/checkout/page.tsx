import type { Metadata } from "next"
import CheckoutClient from "./CheckoutClient"

export const metadata: Metadata = {
  title: "Checkout",
  description: "Complete your order securely with Razorpay.",
  robots: { index: false },
}

export const dynamic = "force-dynamic"

export default function CheckoutPage() {
  const mapsApiKey = (
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    ""
  )
    .trim()
    .replace(/^["']|["']$/g, "")

  return <CheckoutClient mapsApiKey={mapsApiKey} />
}
