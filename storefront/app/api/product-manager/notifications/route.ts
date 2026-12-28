import { NextResponse } from "next/server"
import { z } from "zod"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canSendAdminNotifications } from "@/lib/pm-roles"
import {
  createPmNotification,
  deletePmNotification,
  getPmNotifications,
  markAllPmNotificationsRead,
  updatePmNotificationReadStatus,
} from "@/lib/sheets"

const createSchema = z.object({
  type: z.enum(["ADMIN_ALERT", "ORDER_ALERT", "SYSTEM_ALERT"]).default("ADMIN_ALERT"),
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(120, "Title cannot exceed 120 characters"),
  message: z.string().trim().min(2, "Message must be at least 2 characters").max(500, "Message cannot exceed 500 characters"),
  orderId: z.string().trim().max(80).optional().default(""),
})

const patchSchema = z.union([
  z.object({
    action: z.literal("mark_all_read"),
  }),
  z.object({
    notificationId: z.string().trim().min(1),
    isRead: z.boolean(),
  }),
])

export async function GET(request: Request) {
  const session = await getProductManagerSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }

  try {
    const { searchParams } = new URL(request.url)
    const limitParam = Number(searchParams.get("limit"))
    const statusFilter = searchParams.get("status")?.trim().toLowerCase() || "all"

    const all = await getPmNotifications()
    const unreadCount = all.filter((n) => !n.isRead).length

    let filtered = all
    if (statusFilter === "unread") {
      filtered = all.filter((n) => !n.isRead)
    } else if (statusFilter === "read") {
      filtered = all.filter((n) => n.isRead)
    }

    const notifications =
      Number.isFinite(limitParam) && limitParam > 0
        ? filtered.slice(0, Math.floor(limitParam))
        : filtered

    return NextResponse.json(
      {
        notifications,
        unreadCount,
        totalCount: all.length,
        canSend: canSendAdminNotifications(session.roles),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    )
  } catch (err) {
    console.error("[PM] GET /api/product-manager/notifications:", err)
    return NextResponse.json({ error: "Failed to load notifications" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const session = await getProductManagerSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }
  if (!canSendAdminNotifications(session.roles)) {
    return NextResponse.json(
      { error: "Forbidden: Only Main Admin, Full Access, or Order Status Manager can send notifications." },
      { status: 403 }
    )
  }

  try {
    const body = await request.json().catch(() => ({}))
    const parsed = createSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid notification payload" },
        { status: 400 }
      )
    }

    const notification = await createPmNotification({
      type: parsed.data.type,
      title: parsed.data.title,
      message: parsed.data.message,
      orderId: parsed.data.orderId,
      customerName: "",
    })

    return NextResponse.json({ success: true, notification }, { status: 201 })
  } catch (err) {
    console.error("[PM] POST /api/product-manager/notifications:", err)
    return NextResponse.json({ error: "Failed to create notification" }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  const session = await getProductManagerSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }

  try {
    const body = await request.json().catch(() => ({}))
    const parsed = patchSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid notification update request" }, { status: 400 })
    }

    if ("action" in parsed.data && parsed.data.action === "mark_all_read") {
      const updatedCount = await markAllPmNotificationsRead()
      return NextResponse.json({ success: true, updatedCount })
    }

    if ("notificationId" in parsed.data) {
      const ok = await updatePmNotificationReadStatus(
        parsed.data.notificationId,
        parsed.data.isRead
      )
      if (!ok) {
        return NextResponse.json({ error: "Notification not found" }, { status: 404 })
      }
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: "Invalid request" }, { status: 400 })
  } catch (err) {
    console.error("[PM] PATCH /api/product-manager/notifications:", err)
    return NextResponse.json({ error: "Failed to update notification" }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const session = await getProductManagerSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 })
  }
  if (!canSendAdminNotifications(session.roles)) {
    return NextResponse.json(
      { error: "Forbidden: You do not have permission to delete notifications." },
      { status: 403 }
    )
  }

  try {
    const { searchParams } = new URL(request.url)
    const notificationId = searchParams.get("notificationId")?.trim()
    if (!notificationId) {
      return NextResponse.json({ error: "notificationId is required" }, { status: 400 })
    }

    const ok = await deletePmNotification(notificationId)
    if (!ok) {
      return NextResponse.json({ error: "Notification not found" }, { status: 404 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[PM] DELETE /api/product-manager/notifications:", err)
    return NextResponse.json({ error: "Failed to delete notification" }, { status: 500 })
  }
}
