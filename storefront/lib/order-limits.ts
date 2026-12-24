export const MAX_ORDER_QTY_PER_PRODUCT = 3
export const MAX_ORDER_QTY_MESSAGE =
  "You can order a maximum of 3 units of this product per order."

export function matchesSameProduct(
  a: { id?: string; productId?: string },
  b: { id?: string; productId?: string }
): boolean {
  if (a.productId && b.productId) {
    return a.productId === b.productId
  }
  if (a.productId && b.id) {
    return a.productId === b.id || a.id === b.id
  }
  if (b.productId && a.id) {
    return a.id === b.productId || a.id === b.id
  }
  return Boolean(a.id && b.id && a.id === b.id)
}

export function getTotalProductQuantity<
  T extends { id?: string; productId?: string; quantity: number }
>(items: T[], target: { id?: string; productId?: string }): number {
  return items.reduce(
    (sum, item) => (matchesSameProduct(item, target) ? sum + item.quantity : sum),
    0
  )
}
