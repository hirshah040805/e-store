/**
 * @file scripts/verify-postgres-uat.ts
 * @description UAT verification script for Prisma PostgreSQL backend.
 *   Tests Prisma queries across Users, Products, Orders, OrderStatusHistory,
 *   StockTransactions, Notifications, Blogs, and financial totals.
 *
 * Usage:
 *   npx tsx scripts/verify-postgres-uat.ts
 */

import fs from "fs"
import path from "path"
import { prisma } from "../lib/prisma"

function loadEnvFile() {
  const envPath = path.join(__dirname, "..", ".env.local")
  if (!fs.existsSync(envPath)) return
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith("#")) continue
    const eq = trimmed.indexOf("=")
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    let val = trimmed.slice(eq + 1).trim()
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1)
    }
    if (!process.env[key]) process.env[key] = val
  }
}

loadEnvFile()

async function main() {
  const db = await import("../lib/sheets")

  console.log("🔍 Running UAT verification against Prisma PostgreSQL")

  const [users, products, orders, history, stockTxs, notifications, blogs] = await Promise.all([
    db.getAllUsers(),
    db.getProducts(true),
    db.getAllOrders(),
    db.getOrderStatusHistory(),
    db.getStockTransactions(),
    db.getPmNotifications(),
    db.getBlogs(true),
  ])

  const firstProduct = products[0]
  const firstOrder = orders[0]
  const orderByPayment = firstOrder?.transactionId
    ? await db.getOrderByPaymentId(firstOrder.transactionId)
    : null
  const productByHandle = firstProduct?.handle
    ? await db.getProductByHandle(firstProduct.handle)
    : null
  const analytics = await db.getTodayBusinessAnalytics()

  const summary = {
    backend: "postgres",
    counts: {
      users: users.length,
      products: products.length,
      orders: orders.length,
      orderStatusHistory: history.length,
      stockTransactions: stockTxs.length,
      notifications: notifications.length,
      blogs: blogs.length,
    },
    checks: {
      productByHandleMatched: Boolean(productByHandle && productByHandle.id === firstProduct?.id),
      productHasNormalizedMedia: Boolean(
        firstProduct &&
          ((firstProduct.additionalImages?.length ?? 0) > 0 ||
            (firstProduct.packOptions?.length ?? 0) > 0)
      ),
      orderByPaymentMatched: Boolean(orderByPayment && orderByPayment.orderId === firstOrder?.orderId),
      analyticsLoaded: typeof analytics.cards.totalOrders === "number",
    },
  }

  console.log(JSON.stringify(summary, null, 2))

  if (
    summary.counts.users === 0 ||
    summary.counts.products === 0 ||
    summary.counts.orders === 0 ||
    !summary.checks.productByHandleMatched ||
    !summary.checks.orderByPaymentMatched
  ) {
    throw new Error("UAT verification failed one or more assertions")
  }

  console.log("✅ All UAT PostgreSQL checks passed.")
  await prisma.$disconnect()
}

main().catch(async (err) => {
  console.error("❌ UAT verification failed:", err)
  await prisma.$disconnect()
  process.exit(1)
})
