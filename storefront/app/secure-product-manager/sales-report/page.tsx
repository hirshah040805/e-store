import { redirect } from "next/navigation"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canAccessPMPath } from "@/lib/pm-roles"
import SalesReportClient from "./SalesReportClient"

export const dynamic = "force-dynamic"

export default async function SalesReportPage() {
  const session = await getProductManagerSession()
  if (!session) {
    redirect("/secure-product-login")
  }
  if (!canAccessPMPath(session.roles, "/secure-product-manager/sales-report")) {
    redirect("/secure-product-manager")
  }

  return <SalesReportClient />
}
