import { redirect } from "next/navigation"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canAccessPMPath } from "@/lib/pm-roles"
import { getHeaderConfig } from "@/lib/db/header-config"
import HeaderManageClient from "./HeaderManageClient"

export const dynamic = "force-dynamic"

export default async function HeaderManagePage() {
  const session = await getProductManagerSession()
  if (!session) redirect("/secure-product-login")
  if (!canAccessPMPath(session.roles, "/secure-product-manager/manage-dashboard/header")) {
    redirect("/secure-product-manager")
  }

  const initialConfig = await getHeaderConfig()
  return <HeaderManageClient initialConfig={initialConfig} />
}
