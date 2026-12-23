import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"

const trackLookupSchema = z.object({
  orderId: z.string().trim().min(2, "Order number is required"),
  email: z.string().trim().email("Valid order email is required"),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const parsed = trackLookupSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid order number or email" },
        { status: 400 }
      )
    }

    const { orderId, email } = parsed.data

    const order = await prisma.order.findFirst({
      where: {
        OR: [
          { orderId: { equals: orderId, mode: "insensitive" } },
          { orderNumber: { equals: orderId, mode: "insensitive" } },
        ],
        email: { equals: email, mode: "insensitive" },
      },
      include: {
        orderItems: { select: { productName: true, quantity: true } },
        shipmentEvents: { orderBy: { createdAt: "desc" } },
        statusHistory: { orderBy: { changedAt: "desc" } },
      },
    })

    if (!order) {
      return NextResponse.json(
        { error: "No matching order found for that order number and email." },
        { status: 404 }
      )
    }

    const productSummary =
      order.orderItems.length > 0
        ? order.orderItems.map((i) => `${i.productName} × ${i.quantity}`).join(", ")
        : "CLASPO Order"

    return NextResponse.json({
      success: true,
      tracking: {
        orderId: order.orderId,
        status: order.orderStatus || "Pending",
        product: productSummary,
        courierName: order.courierName || "",
        awbNumber: order.awbNumber || "",
        trackingUrl: order.trackingUrl || "",
        bookingDate: order.bookingDate?.toISOString() ?? "",
        createdAt: order.createdAt.toISOString(),
        acceptedAt: order.acceptedAt?.toISOString() ?? null,
        packingAt: order.packingAt?.toISOString() ?? null,
        readyToShipAt: order.readyToShipAt?.toISOString() ?? null,
        shippingAt: order.shippingAt?.toISOString() ?? null,
        collectedAt: order.collectedAt?.toISOString() ?? null,
        shipmentEvents: order.shipmentEvents.map((e) => ({
          eventId: e.eventId,
          eventStatus: e.eventStatus,
          eventType: e.eventType,
          eventLocation: e.eventLocation,
          instructions: e.instructions,
          eventTimestamp: e.eventTimestamp || e.createdAt.toISOString(),
          source: e.source,
        })),
        history: order.statusHistory.map((h) => ({
          historyId: h.historyId,
          previousStatus: h.previousStatus,
          newStatus: h.newStatus,
          changedAt: h.changedAt.toISOString(),
          remarks: h.remarks,
        })),
      },
    })
  } catch (err) {
    console.error("[Track Order Lookup Error]", err)
    return NextResponse.json({ error: "Failed to look up order tracking" }, { status: 500 })
  }
}
