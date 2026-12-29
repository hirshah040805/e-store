/**
 * @file lib/shipping.ts
 * @description Centralized business logic and constants for shipping calculations.
 */

/**
 * Free shipping threshold: Orders with Product Subtotal + GST Amount (before any
 * coupon or wallet discounts) of ₹899 or above qualify for free shipping.
 * - (Product Subtotal + GST Amount) < 899 -> Standard Delhivery shipping charge applies.
 * - (Product Subtotal + GST Amount) >= 899 -> Free shipping (₹0).
 */
export const FREE_SHIPPING_THRESHOLD = 899

export function isEligibleForFreeShipping(deliveryEligibilityAmount: number): boolean {
  if (typeof deliveryEligibilityAmount !== "number" || !Number.isFinite(deliveryEligibilityAmount)) {
    return false
  }
  const rounded = Math.round(deliveryEligibilityAmount * 100) / 100
  return rounded >= FREE_SHIPPING_THRESHOLD
}

/**
 * Temporary payment-testing override: waive shipping when cart/order contains only "Pulse".
 */
export function isPulseOnlyOrder(
  items: ReadonlyArray<{ product?: { name?: string | null } | null }>
): boolean {
  return (
    items.length > 0 &&
    items.every((item) => (item.product?.name || "").trim().toLowerCase() === "pulse")
  )
}
