import { redirect } from "next/navigation"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canAccessPMPath } from "@/lib/pm-roles"
import { listHomepageProductCards, listSelectableProducts } from "@/lib/db/manage-sections"
import ProductCardManageClient from "./ProductCardManageClient"

export const dynamic = "force-dynamic"

export default async function ProductCardManagePage() {
  const session = await getProductManagerSession()
  if (!session) redirect("/secure-product-login")
  if (!canAccessPMPath(session.roles, "/secure-product-manager/manage-dashboard")) {
    redirect("/secure-product-manager")
  }
  const [cards, products] = await Promise.all([
    listHomepageProductCards(),
    listSelectableProducts(),
  ])
  return <ProductCardManageClient initialCards={cards} products={products} />
}
