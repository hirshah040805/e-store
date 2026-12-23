import { prisma } from "@/lib/prisma"
import { sendOwnerLowStockEmail } from "@/lib/email"

const ALERT_COOLDOWN_MS = 24 * 60 * 60 * 1000

export async function checkAndSendLowStockAlerts(
  productIds: string[],
  force = false
): Promise<{ checked: number; alerted: string[]; errors: string[] }> {
  const uniqueIds = Array.from(new Set(productIds.filter(Boolean)))
  if (uniqueIds.length === 0) {
    return { checked: 0, alerted: [], errors: [] }
  }

  const products = await prisma.product.findMany({
    where: { productId: { in: uniqueIds }, status: "Active" },
    select: {
      productId: true,
      productName: true,
      sku: true,
      shortDescription: true,
      primaryImage: true,
      stock: true,
      reorderPoint: true,
      lowStockAlertedAt: true,
    },
  })

  const alerted: string[] = []
  const errors: string[] = []
  const now = Date.now()

  for (const p of products) {
    if (p.stock > p.reorderPoint) continue
    if (!force && p.lowStockAlertedAt && now - p.lowStockAlertedAt.getTime() < ALERT_COOLDOWN_MS) {
      continue
    }

    const res = await sendOwnerLowStockEmail({
      sku: p.sku || p.productId,
      productName: p.productName,
      productMeta: p.shortDescription || undefined,
      imageUrl: p.primaryImage || undefined,
      unitsLeft: p.stock,
      reorderPoint: p.reorderPoint,
      warehouse: "Ahmedabad warehouse",
    })

    if (res.success) {
      alerted.push(p.productId)
      await prisma.product
        .update({
          where: { productId: p.productId },
          data: { lowStockAlertedAt: new Date() },
        })
        .catch(() => {})
    } else if (res.error) {
      errors.push(`${p.productName}: ${res.error}`)
    }
  }

  return { checked: products.length, alerted, errors }
}
