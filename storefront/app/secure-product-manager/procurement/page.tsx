import { redirect } from "next/navigation"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canAccessPMPath } from "@/lib/pm-roles"
import ProcurementClient from "./ProcurementClient"

export const dynamic = "force-dynamic"

export default async function ProcurementPage() {
  const session = await getProductManagerSession()
  if (!session) redirect("/secure-product-login")
  if (!canAccessPMPath(session.roles, "/secure-product-manager/procurement")) {
    redirect("/secure-product-manager")
  }
  return <ProcurementClient />
}
