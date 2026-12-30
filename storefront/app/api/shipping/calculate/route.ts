/**
 * @file app/api/shipping/calculate/route.ts
 * @description Secure server-side shipping rate calculation endpoint for Delhivery.
 *
 * Rules:
 *   - PIN code is strictly validated (6 digits).
 *   - Product weights, dimensions, and prices are fetched strictly from server-side database.
 *     Client-supplied weights, dimensions, and prices are NEVER trusted.
 *   - Stops calculation and names the offending product if any product is missing dimensions/weight.
 *   - No fake or automatic ₹0 free shipping.
 */

import { NextResponse } from "next/server"
import { z } from "zod"
import { getProductsByIdentifiers } from "@/lib/db/catalog"
import { calculateOrderLineGst, getEffectivePricing } from "@/lib/pricing"
import { isEligibleForFreeShipping, isPulseOnlyOrder } from "@/lib/shipping"
import {
  calculateDelhiveryShippingRate,
  calculatePackageDimensionsAndWeight,
  isValidPincode,
  type ShippingRateCalculationResult,
} from "@/lib/delhivery"

const SHIPPING_CACHE_TTL_MS = 60_000
const shippingRateCache = new Map<
  string,
  { expiresAt: number; rateResult: ShippingRateCalculationResult; city: string; state: string }
>()

const calculateShippingSchema = z.object({
  pincode: z.string().trim().min(6).max(6),
  couponCode: z.string().trim().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().optional(),
        handle: z.string().optional(),
        quantity: z.number().int().positive().max(1000),
        selectedPack: z
          .object({
            id: z.string(),
            quantity: z.number().int().min(1),
            label: z.string().optional(),
          })
          .nullable()
          .optional(),
      })
    )
    .min(1, "At least one product item is required."),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const parsed = calculateShippingSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Invalid shipping calculation request.",
        },
        { status: 400 }
      )
    }

    const { pincode, items } = parsed.data

    if (!isValidPincode(pincode)) {
      return NextResponse.json(
        {
          success: false,
          error: "Please enter a valid 6-digit delivery PIN code.",
        },
        { status: 400 }
      )
    }

    // Fetch only the requested products from PostgreSQL
    const identifiers = items.flatMap((i) =>
      [i.productId, i.handle].filter((v): v is string => Boolean(v && v.trim()))
    )
    const catalogProducts = await getProductsByIdentifiers(identifiers)

    // Resolve products and build item array
    const resolvedItems: Array<{ product: (typeof catalogProducts)[0]; quantity: number }> = []

    for (const item of items) {
      const match =
        (item.productId
          ? catalogProducts.find((p) => p.productId === item.productId || p.id === item.productId)
          : undefined) ||
        (item.handle
          ? catalogProducts.find(
              (p) =>
                p.handle === item.handle ||
                p.slug === item.handle ||
                p.id === item.handle ||
                p.productId === item.handle
            )
          : undefined)

      if (!match) {
        return NextResponse.json(
          {
            success: false,
            error: "One or more products in your cart could not be found in the catalog.",
          },
          { status: 400 }
        )
      }

      let productForShipping = match
      if (item.selectedPack && Array.isArray(match.packOptions) && match.packOptions.length > 0) {
        const matchedPack = match.packOptions.find(
          (p) => p.id === item.selectedPack!.id || p.quantity === item.selectedPack!.quantity
        )
        if (matchedPack) {
          productForShipping = {
            ...match,
            price: matchedPack.price,
            discountPrice: matchedPack.discountPrice ?? null,
            gstRate: matchedPack.gstRate ?? match.gstRate ?? 0,
            length: matchedPack.length ?? match.length,
            width: matchedPack.width ?? match.width,
            height: matchedPack.height ?? match.height,
            actualWeight: matchedPack.actualWeight ?? match.actualWeight,
            weightUnit: matchedPack.weightUnit ?? match.weightUnit,
          }
        }
      }

      resolvedItems.push({
        product: productForShipping,
        quantity: item.quantity,
      })
    }

    // Calculate delivery eligibility = Product Subtotal + GST Amount (before any coupon/wallet discounts)
    let merchandiseSubtotal = 0
    let deliveryEligibilityAmount = 0
    for (const item of resolvedItems) {
      const { sellingPrice } = getEffectivePricing(item.product)
      const lineGst = calculateOrderLineGst({
        unitSellingPrice: sellingPrice,
        quantity: item.quantity,
        gstRate: item.product.gstRate ?? 0,
      })
      merchandiseSubtotal = Math.round((merchandiseSubtotal + lineGst.taxableAmount) * 100) / 100
      deliveryEligibilityAmount =
        Math.round((deliveryEligibilityAmount + lineGst.finalProductAmount) * 100) / 100
    }

    const freeShipping =
      isEligibleForFreeShipping(deliveryEligibilityAmount) ||
      isPulseOnlyOrder(resolvedItems)

    const pkg = calculatePackageDimensionsAndWeight(resolvedItems)
    const cacheKey =
      "error" in pkg ? null : `${pincode}:${pkg.chargeableWeightGrams}`
    const cached = cacheKey ? shippingRateCache.get(cacheKey) : undefined
    const isCacheFresh = Boolean(cached && cached.expiresAt > Date.now())

    // Calculate shipping rate using Delhivery shipping service (with 60s TTL cache per pincode + chargeable weight)
    const rateResult = isCacheFresh
      ? cached!.rateResult
      : await calculateDelhiveryShippingRate({
          destinationPincode: pincode,
          items: resolvedItems,
        })

    if (!rateResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: rateResult.error || "Unable to calculate shipping charges. Please try again.",
          unserviceable: rateResult.serviceable === false,
          unconfigured: rateResult.unconfigured === true,
          chargeableWeightGrams: rateResult.chargeableWeightGrams,
          dimensions: rateResult.dimensions,
        },
        { status: 422 }
      )
    }

    const finalShippingCharge = freeShipping ? 0 : (rateResult.shippingCharge ?? 0)

    let resolvedCity = isCacheFresh ? cached!.city : (rateResult.city || "").trim()
    let resolvedState = isCacheFresh ? cached!.state : (rateResult.state || "").trim()

    // Free permanent fallback via India Post public API if Delhivery did not include city/state
    if (!isCacheFresh && (!resolvedCity || !resolvedState)) {
      try {
        const poRes = await fetch(`https://api.postalpincode.in/pincode/${encodeURIComponent(pincode)}`, {
          signal: AbortSignal.timeout(3500),
        })
        if (poRes.ok) {
          const poData = await poRes.json()
          const postOffice = Array.isArray(poData) ? poData[0]?.PostOffice?.[0] : null
          if (postOffice) {
            if (!resolvedCity) resolvedCity = String(postOffice.District || postOffice.Block || "").trim()
            if (!resolvedState) resolvedState = String(postOffice.State || "").trim()
          }
        }
      } catch {
        // Non-blocking fallback
      }
    }

    if (cacheKey && !isCacheFresh) {
      shippingRateCache.set(cacheKey, {
        expiresAt: Date.now() + SHIPPING_CACHE_TTL_MS,
        rateResult,
        city: resolvedCity,
        state: resolvedState,
      })
    }

    return NextResponse.json({
      success: true,
      shippingCharge: finalShippingCharge,
      originalShippingCharge: rateResult.shippingCharge,
      isFreeShipping: freeShipping,
      merchandiseSubtotal,
      deliveryEligibilityAmount,
      currency: rateResult.currency || "INR",
      shippingProvider: rateResult.shippingProvider,
      chargeableWeightGrams: rateResult.chargeableWeightGrams,
      actualWeightGrams: rateResult.actualWeightGrams,
      volumetricWeightGrams: rateResult.volumetricWeightGrams,
      dimensions: rateResult.dimensions,
      pincode: rateResult.destinationPincode,
      originPincode: rateResult.originPincode,
      city: resolvedCity,
      state: resolvedState,
    })
  } catch (err: any) {
    console.error("Shipping calculate API error:", err)
    return NextResponse.json(
      {
        success: false,
        error: "Unable to calculate shipping charges. Please try again.",
      },
      { status: 500 }
    )
  }
}
