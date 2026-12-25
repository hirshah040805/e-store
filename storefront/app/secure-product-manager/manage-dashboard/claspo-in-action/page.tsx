import { redirect } from "next/navigation"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canAccessPMPath } from "@/lib/pm-roles"
import { listClaspoInAction } from "@/lib/db/manage-sections"
import ClaspoInActionClient from "./ClaspoInActionClient"

export const dynamic = "force-dynamic"

export default async function ClaspoInActionManagePage() {
  const session = await getProductManagerSession()
  if (!session) redirect("/secure-product-login")
  if (!canAccessPMPath(session.roles, "/secure-product-manager/manage-dashboard")) {
    redirect("/secure-product-manager")
  }
  const items = await listClaspoInAction()
  return <ClaspoInActionClient initialItems={items} />
}
