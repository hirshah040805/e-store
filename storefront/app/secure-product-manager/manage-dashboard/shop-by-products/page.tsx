import { redirect } from "next/navigation"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canAccessPMPath } from "@/lib/pm-roles"
import { listShopByProducts } from "@/lib/db/manage-sections"
import ShopByProductsClient from "./ShopByProductsClient"

export const dynamic = "force-dynamic"

export default async function ShopByProductsManagePage() {
  const session = await getProductManagerSession()
  if (!session) redirect("/secure-product-login")
  if (!canAccessPMPath(session.roles, "/secure-product-manager/manage-dashboard")) {
    redirect("/secure-product-manager")
  }
  const items = await listShopByProducts()
  return <ShopByProductsClient initialItems={items} />
}
