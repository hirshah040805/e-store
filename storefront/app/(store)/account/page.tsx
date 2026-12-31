import type { Metadata } from "next"
import AccountClient from "./AccountClient"

export const metadata: Metadata = {
  title: "My Account | CLASPO — Smart Home Solutions",
  description: "Manage your profile, view order history, update settings, and track shipments on CLASPO.",
}

export const dynamic = "force-dynamic"

export default function AccountPage() {
  const mapsApiKey = (
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    ""
  )
    .trim()
    .replace(/^["']|["']$/g, "")

  return <AccountClient mapsApiKey={mapsApiKey} />
}
