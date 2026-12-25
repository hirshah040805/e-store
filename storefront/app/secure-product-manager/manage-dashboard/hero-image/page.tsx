import { redirect } from "next/navigation"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canAccessPMPath } from "@/lib/pm-roles"
import { listHeroBanners } from "@/lib/db/hero-banner"
import { listSelectableProducts } from "@/lib/db/manage-sections"
import ManageDashboardClient from "../ManageDashboardClient"

export const dynamic = "force-dynamic"

export default async function HeroImageManagePage() {
  const session = await getProductManagerSession()
  if (!session) redirect("/secure-product-login")
  if (!canAccessPMPath(session.roles, "/secure-product-manager/manage-dashboard")) {
    redirect("/secure-product-manager")
  }
  const [banners, products] = await Promise.all([
    listHeroBanners(),
    listSelectableProducts(),
  ])
  return <ManageDashboardClient initialBanners={banners} products={products} />
}
