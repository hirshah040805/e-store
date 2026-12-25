import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getProducts, getProductByHandle } from "@/lib/sheets"
import { ProductSchema } from "@/components/ProductSchema"
import ProductDetailClient from "@/components/ProductDetailClient"

// Pre-render product pages; revalidate every 60s and on portal mutations
export const revalidate = 60

export async function generateStaticParams() {
  const products = await getProducts().catch((err) => {
    console.error("[ProductDetailPage] generateStaticParams failed to fetch products:", err?.message || err)
    return []
  })
  return products.map((p) => ({ handle: p.handle }))
}

interface PageProps {
  params: Promise<{ handle: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle } = await params
  const product = await getProductByHandle(handle)
  if (!product || product.status === "Inactive") return { title: "Product Not Found" }

  return {
    title: product.name,
    description: product.description || undefined,
    openGraph: {
      title: product.name,
      description: product.description || undefined,
      images: product.imageUrl ? [{ url: product.imageUrl }] : [],
    },
  }
}

export default async function ProductDetailPage({ params }: PageProps) {
  const { handle } = await params
  const product = await getProductByHandle(handle)

  if (!product || product.status === "Inactive") notFound()

  // Never expose Active Stock to customer-facing pages
  const { activeStock: _a, colors, ...rest } = product
  const publicProduct = {
    ...rest,
    colors: Array.isArray(colors)
      ? colors.map(({ activeStock: _ca, ...cRest }) => cRest)
      : colors,
  }

  const allProducts = await getProducts().catch(() => [])
  const currentPid = product.productId || product.id
  const activeOthers = allProducts.filter(
    (p) => p.status !== "Inactive" && (p.productId || p.id) !== currentPid
  )
  const preferredIds = Array.isArray(product.relatedProductIds) ? product.relatedProductIds : []
  const picked: typeof activeOthers = []
  for (const rid of preferredIds) {
    const found = activeOthers.find((p) => (p.productId || p.id) === rid || p.id === rid)
    if (found && !picked.some((x) => (x.productId || x.id) === (found.productId || found.id))) {
      picked.push(found)
    }
  }
  const remaining = activeOthers
    .filter((p) => !picked.some((x) => (x.productId || x.id) === (p.productId || p.id)))
    .sort((a, b) => {
      const aSame = a.category === product.category ? 0 : 1
      const bSame = b.category === product.category ? 0 : 1
      return aSame - bSame
    })
  const relatedProducts = [...picked, ...remaining]
    .slice(0, 3)
    .map(({ activeStock: _ra, colors: _rc, ...rRest }) => rRest)

  return (
    <>
      <ProductSchema product={publicProduct} />
      <ProductDetailClient product={publicProduct} relatedProducts={relatedProducts} />
    </>
  )
}
