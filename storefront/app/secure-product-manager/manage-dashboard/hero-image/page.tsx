import { redirect } from "next/navigation"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canAccessPMPath } from "@/lib/pm-roles"
import { listHeroBanners } from "@/lib/db/hero-banner"
import ManageDashboardClient from "../ManageDashboardClient"

export const dynamic = "force-dynamic"

export default async function HeroImageManagePage() {
  const session = await getProductManagerSession()
  if (!session) redirect("/secure-product-login")
  if (!canAccessPMPath(session.roles, "/secure-product-manager/manage-dashboard")) {
    redirect("/secure-product-manager")
  }
  const banners = await listHeroBanners()
  return <ManageDashboardClient initialBanners={banners} />
}
