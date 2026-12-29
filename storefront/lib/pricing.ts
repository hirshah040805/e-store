import type { Product, ProductPackOption } from "@/lib/sheets"

export interface EffectivePricing {
  regularPrice: number
  discountPrice: number | null
  sellingPrice: number
  hasDiscount: boolean
  discountPercent: number
}

export function getEffectivePricing(product: Pick<Product, "price" | "discountPrice">): EffectivePricing {
  const regularPrice = Number.isFinite(Number(product.price)) ? Number(product.price) : 0
  const parsedDiscount =
    product.discountPrice != null && Number.isFinite(Number(product.discountPrice))
      ? Number(product.discountPrice)
      : null
  const hasDiscount = Boolean(
    parsedDiscount !== null && parsedDiscount > 0 && parsedDiscount < regularPrice
  )
  const sellingPrice = hasDiscount ? parsedDiscount! : regularPrice
  const discountPercent = hasDiscount
    ? Math.round(((regularPrice - parsedDiscount!) / regularPrice) * 100)
    : 0

  return {
    regularPrice,
    discountPrice: hasDiscount ? parsedDiscount : null,
    sellingPrice,
    hasDiscount,
    discountPercent,
  }
}

export interface PackPricingCalculation {
  mrp: number
  sellingPrice: number
  gstRate: number
  gstAmount: number
  grossAmount: number
}

export interface OrderLineGstCalculation {
  unitSellingPrice: number
  quantity: number
  taxableAmount: number
  gstRate: number
  gstAmount: number
  finalProductAmount: number
}

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100
}

/**
 * Computes forward GST Amount and Gross Amount from MRP, Selling Price, and GST Rate (%).
 * Formula:
 *   GST Amount = Selling Price * GST Rate / 100
 *   Gross Amount = Selling Price
 */
export function calculatePackPricing(params: {
  mrp: number
  sellingPrice: number
  gstRate: number
}): PackPricingCalculation {
  const mrp = round2(Math.max(0, params.mrp))
  const sellingPrice = round2(Math.max(0, params.sellingPrice))
  const gstRate = round2(Math.max(0, params.gstRate))
  const gstAmount = gstRate > 0 ? round2((sellingPrice * gstRate) / 100) : 0
  const grossAmount = round2(sellingPrice)

  return {
    mrp,
    sellingPrice,
    gstRate,
    gstAmount,
    grossAmount,
  }
}

/**
 * Computes order-line GST at checkout/payment time:
 *   Taxable Amount = Product Selling Price * Quantity
 *   GST Amount = Taxable Amount * GST Rate / 100
 *   Final Product Amount = Taxable Amount + GST Amount
 */
export function calculateOrderLineGst(params: {
  unitSellingPrice: number
  quantity: number
  gstRate: number
}): OrderLineGstCalculation {
  const unitSellingPrice = round2(Math.max(0, params.unitSellingPrice))
  const quantity = Math.max(1, Math.floor(Number(params.quantity) || 1))
  const taxableAmount = round2(unitSellingPrice * quantity)
  const gstRate = round2(Math.max(0, params.gstRate))
  const gstAmount = gstRate > 0 ? round2((taxableAmount * gstRate) / 100) : 0
  const finalProductAmount = round2(taxableAmount + gstAmount)

  return {
    unitSellingPrice,
    quantity,
    taxableAmount,
    gstRate,
    gstAmount,
    finalProductAmount,
  }
}

export interface ProductCardDisplayPricing extends EffectivePricing {
  hasPackOptions: boolean
  availablePacks: ProductPackOption[]
  allPacksUnavailable: boolean
  lowestPack: ProductPackOption | null
}

/**
 * Resolves the customer-facing product card price:
 * - For products with packOptions, picks the lowest Selling Price among active/available packs.
 * - If no pack is active/available, marks allPacksUnavailable = true.
 * - For products without packOptions, falls back to product-level getEffectivePricing.
 */
export function getProductCardDisplayPricing(
  product: Pick<Product, "price" | "discountPrice" | "packOptions">
): ProductCardDisplayPricing {
  const packs = Array.isArray(product.packOptions) ? product.packOptions : []
  const hasPackOptions = packs.length > 0

  if (!hasPackOptions) {
    return {
      ...getEffectivePricing(product),
      hasPackOptions: false,
      availablePacks: [],
      allPacksUnavailable: false,
      lowestPack: null,
    }
  }

  const availablePacks = packs.filter(
    (p) => p.status !== "Inactive" && p.available !== false && (p.stock == null || p.stock > 0)
  )

  if (availablePacks.length === 0) {
    return {
      regularPrice: 0,
      discountPrice: null,
      sellingPrice: 0,
      hasDiscount: false,
      discountPercent: 0,
      hasPackOptions: true,
      availablePacks: [],
      allPacksUnavailable: true,
      lowestPack: null,
    }
  }

  let bestPack = availablePacks[0]
  let bestPricing = getEffectivePricing(bestPack)

  for (let i = 1; i < availablePacks.length; i++) {
    const candidate = availablePacks[i]
    const candidatePricing = getEffectivePricing(candidate)
    if (
      candidatePricing.sellingPrice < bestPricing.sellingPrice ||
      (candidatePricing.sellingPrice === bestPricing.sellingPrice &&
        candidatePricing.regularPrice < bestPricing.regularPrice)
    ) {
      bestPack = candidate
      bestPricing = candidatePricing
    }
  }

  return {
    ...bestPricing,
    hasPackOptions: true,
    availablePacks,
    allPacksUnavailable: false,
    lowestPack: bestPack,
  }
}

/**
 * Determines whether a product is effectively out of stock across its
 * product-level stock, pack options, and color variants.
 */
export function isProductOutOfStock(
  product: Pick<Product, "inStock" | "stock" | "price" | "discountPrice" | "packOptions" | "colors">
): boolean {
  const { hasPackOptions, availablePacks, allPacksUnavailable } = getProductCardDisplayPricing(product)
  const singlePack = availablePacks.length === 1 ? availablePacks[0] : null
  const availableColors = Array.isArray(product.colors)
    ? product.colors.filter((c) => c.available !== false && (c.stock == null || c.stock > 0))
    : []
  const hasColorConfig = Array.isArray(product.colors) && product.colors.length > 0
  const allColorsUnavailable = hasColorConfig && availableColors.length === 0
  const effectivePassiveStock =
    singlePack && singlePack.stock != null
      ? singlePack.stock
      : hasColorConfig && availableColors.length === 1 && availableColors[0].stock != null
        ? availableColors[0].stock
        : product.stock

  return (
    product.inStock === false ||
    allPacksUnavailable ||
    allColorsUnavailable ||
    (!hasPackOptions && effectivePassiveStock !== undefined && effectivePassiveStock <= 0)
  )
}

/**
 * Resolves the default available colour when transferring a product from Wishlist to Cart.
 * Priority:
 *  1. Configured default colour (if available & in stock)
 *  2. First available colour variant from database
 *  3. Null if product has no colour variants configured
 */
export function resolveDefaultWishlistColor(
  product: Pick<Product, "colors">
): {
  ok: boolean
  color: Product["colors"] extends Array<infer T> ? T | null : any
  reason?: string
} {
  const colors = Array.isArray(product.colors) ? product.colors : []
  if (colors.length === 0) {
    return { ok: true, color: null }
  }
  const availableColors = colors.filter(
    (c) => c.available !== false && (c.stock == null || c.stock > 0)
  )
  if (availableColors.length === 0) {
    return {
      ok: false,
      color: null,
      reason: "All colour variants for this product are currently unavailable.",
    }
  }
  const defaultColor =
    availableColors.find((c) => Boolean((c as { isDefault?: boolean }).isDefault)) ??
    availableColors[0]
  return { ok: true, color: defaultColor }
}
