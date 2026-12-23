import crypto from "crypto"
import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canAccessPMApiPath } from "@/lib/pm-roles"
import { sendVendorPurchaseOrderEmail } from "@/lib/email"
import { checkAndSendLowStockAlerts } from "@/lib/stock-alerts"

export async function GET() {
  const session = await getProductManagerSession()
  if (!session || !canAccessPMApiPath(session.roles, "/api/product-manager/procurement")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const [products, vendors, purchaseOrders] = await Promise.all([
      prisma.product.findMany({
        where: { status: "Active" },
        orderBy: [{ stock: "asc" }, { productName: "asc" }],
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
      }),
      prisma.vendor.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.purchaseOrder.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { vendor: { select: { name: true, email: true } } },
      }),
    ])

    const lowStockProducts = products.filter((p) => p.stock <= p.reorderPoint)

    return NextResponse.json({
      success: true,
      lowStockProducts,
      allProducts: products,
      vendors,
      purchaseOrders: purchaseOrders.map((po) => ({
        ...po,
        unitPrice: po.unitPrice != null ? Number(po.unitPrice) : null,
        createdAt: po.createdAt.toISOString(),
        emailSentAt: po.emailSentAt?.toISOString() ?? null,
      })),
    })
  } catch (err) {
    console.error("[Procurement GET Error]", err)
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load procurement data (run npx prisma generate and restart dev server)",
      },
      { status: 500 }
    )
  }
}

const createVendorSchema = z.object({
  action: z.literal("create_vendor"),
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  phone: z.string().trim().optional().default(""),
  warehouse: z.string().trim().optional().default("Ahmedabad warehouse"),
})

const createPoSchema = z.object({
  action: z.literal("create_po"),
  vendorId: z.string().trim().min(1),
  productId: z.string().trim().min(1),
  quantity: z.number().int().min(1).max(100000),
  warehouse: z.string().trim().min(2).default("Ahmedabad warehouse"),
  replyBy: z.string().trim().optional().default(""),
  notes: z.string().trim().optional().default(""),
})

const lowStockAlertSchema = z.object({
  action: z.literal("send_low_stock_alert"),
  productId: z.string().trim().min(1),
})

const updateReorderSchema = z.object({
  action: z.literal("update_reorder_point"),
  productId: z.string().trim().min(1),
  reorderPoint: z.number().int().min(0).max(100000),
})

export async function POST(request: Request) {
  const session = await getProductManagerSession()
  if (!session || !canAccessPMApiPath(session.roles, "/api/product-manager/procurement")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = await request.json()

    if (body?.action === "create_vendor") {
      const parsed = createVendorSchema.safeParse(body)
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid vendor data" }, { status: 400 })
      }
      const vendor = await prisma.vendor.create({
        data: {
          vendorId: `ven_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`,
          name: parsed.data.name,
          email: parsed.data.email,
          phone: parsed.data.phone,
          warehouse: parsed.data.warehouse,
        },
      })
      return NextResponse.json({ success: true, vendor })
    }

    if (body?.action === "send_low_stock_alert") {
      const parsed = lowStockAlertSchema.safeParse(body)
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid productId" }, { status: 400 })
      }
      const result = await checkAndSendLowStockAlerts([parsed.data.productId], true)
      if (result.errors.length > 0) {
        return NextResponse.json({ error: result.errors[0] }, { status: 400 })
      }
      return NextResponse.json({ success: true, result })
    }

    if (body?.action === "update_reorder_point") {
      const parsed = updateReorderSchema.safeParse(body)
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid reorder point" }, { status: 400 })
      }
      await prisma.product.update({
        where: { productId: parsed.data.productId },
        data: { reorderPoint: parsed.data.reorderPoint },
      })
      return NextResponse.json({ success: true })
    }

    if (body?.action === "create_po") {
      const parsed = createPoSchema.safeParse(body)
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid PO data" }, { status: 400 })
      }
      const [vendor, product] = await Promise.all([
        prisma.vendor.findUnique({ where: { vendorId: parsed.data.vendorId } }),
        prisma.product.findUnique({ where: { productId: parsed.data.productId } }),
      ])
      if (!vendor) return NextResponse.json({ error: "Vendor not found" }, { status: 404 })
      if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 })

      const poId = `PO-${new Date().getFullYear().toString().slice(-2)}${String(Date.now()).slice(-4)}`
      const emailRes = await sendVendorPurchaseOrderEmail({
        to: vendor.email,
        poId,
        vendorName: vendor.name,
        sku: product.sku || product.productId,
        productName: product.productName,
        productMeta: product.shortDescription || undefined,
        imageUrl: product.primaryImage || undefined,
        quantity: parsed.data.quantity,
        warehouse: parsed.data.warehouse || vendor.warehouse,
        replyBy: parsed.data.replyBy,
        notes: parsed.data.notes,
      })

      const po = await prisma.purchaseOrder.create({
        data: {
          poId,
          vendorId: vendor.vendorId,
          productId: product.productId,
          sku: product.sku || product.productId,
          productName: product.productName,
          productMeta: product.shortDescription || "",
          imageUrl: product.primaryImage || "",
          quantity: parsed.data.quantity,
          warehouse: parsed.data.warehouse || vendor.warehouse,
          replyBy: parsed.data.replyBy,
          notes: parsed.data.notes,
          status: emailRes.success ? "Sent" : "Draft",
          emailSentAt: emailRes.success ? new Date() : null,
        },
        include: { vendor: { select: { name: true, email: true } } },
      })

      return NextResponse.json({
        success: true,
        purchaseOrder: {
          ...po,
          unitPrice: po.unitPrice != null ? Number(po.unitPrice) : null,
          createdAt: po.createdAt.toISOString(),
          emailSentAt: po.emailSentAt?.toISOString() ?? null,
        },
        emailResult: emailRes,
      })
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 })
  } catch (err) {
    console.error("[Procurement API Error]", err)
    return NextResponse.json({ error: "Procurement request failed" }, { status: 500 })
  }
}
