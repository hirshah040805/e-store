"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import type { PmNotificationRecord } from "@/lib/sheets"
import { usePmNotification } from "../PmPopupNotification"

function formatIstFull(iso: string): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })} IST`
}

function getNotificationHref(n: PmNotificationRecord): string {
  if (n.type === "CANCELLATION_REQUESTED") {
    return "/secure-product-manager/returns"
  }
  return n.orderId
    ? `/secure-product-manager/orders/${encodeURIComponent(n.orderId)}`
    : "/secure-product-manager/orders"
}

export default function NotificationsClient({ canSend = false }: { canSend?: boolean }) {
  const router = useRouter()
  const notify = usePmNotification()
  const [notifications, setNotifications] = useState<PmNotificationRecord[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [busyId, setBusyId] = useState<string | null>(null)
  const [composeOpen, setComposeOpen] = useState(false)
  const [sending, setSending] = useState(false)
  const [draftTitle, setDraftTitle] = useState("")
  const [draftMessage, setDraftMessage] = useState("")
  const [draftType, setDraftType] = useState<"ADMIN_ALERT" | "ORDER_ALERT" | "SYSTEM_ALERT">("ADMIN_ALERT")
  const [draftOrderId, setDraftOrderId] = useState("")

  const loadNotifications = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const res = await fetch("/api/product-manager/notifications", { cache: "no-store" })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || "Failed to load notifications")
      } else {
        setNotifications(data.notifications || [])
        setUnreadCount(Number(data.unreadCount) || 0)
      }
    } catch {
      setError("Network error while loading notifications.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadNotifications()
    const onUpdated = () => void loadNotifications()
    window.addEventListener("pm-notifications-updated", onUpdated)
    return () => window.removeEventListener("pm-notifications-updated", onUpdated)
  }, [loadNotifications])

  const handleMarkAllRead = async () => {
    await fetch("/api/product-manager/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_all_read" }),
    })
    window.dispatchEvent(new Event("pm-notifications-updated"))
    await loadNotifications()
  }

  const handleToggleRead = async (n: PmNotificationRecord, nextRead: boolean) => {
    setBusyId(n.notificationId)
    try {
      await fetch("/api/product-manager/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId: n.notificationId, isRead: nextRead }),
      })
      window.dispatchEvent(new Event("pm-notifications-updated"))
      await loadNotifications()
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (notificationId: string) => {
    setBusyId(notificationId)
    try {
      const res = await fetch(
        `/api/product-manager/notifications?notificationId=${encodeURIComponent(notificationId)}`,
        { method: "DELETE" }
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        notify.error(data.error || "Failed to delete notification.")
        return
      }
      notify.success("Notification deleted.")
      window.dispatchEvent(new Event("pm-notifications-updated"))
      await loadNotifications()
    } finally {
      setBusyId(null)
    }
  }

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSend) return
    if (draftTitle.trim().length < 2 || draftMessage.trim().length < 2) {
      notify.warning("Please enter both a title and a message (min 2 characters).")
      return
    }
    setSending(true)
    try {
      const res = await fetch("/api/product-manager/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: draftType,
          title: draftTitle.trim(),
          message: draftMessage.trim(),
          orderId: draftOrderId.trim(),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        notify.error(data.error || "Failed to send notification.")
        return
      }
      notify.success("Notification sent to admin panel.")
      setDraftTitle("")
      setDraftMessage("")
      setDraftOrderId("")
      setComposeOpen(false)
      window.dispatchEvent(new Event("pm-notifications-updated"))
      await loadNotifications()
    } catch {
      notify.error("Network error while sending notification.")
    } finally {
      setSending(false)
    }
  }

  const handleOpenNotification = async (n: PmNotificationRecord) => {
    if (!n.isRead) {
      await fetch("/api/product-manager/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId: n.notificationId, isRead: true }),
      }).catch(() => {})
      window.dispatchEvent(new Event("pm-notifications-updated"))
    }
    router.push(getNotificationHref(n))
  }

  const filtered = notifications.filter((n) => {
    if (filter === "unread") return !n.isRead
    if (filter === "read") return n.isRead
    return true
  })

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 14,
          marginBottom: 22,
        }}
      >
        <div>
          <h1 className="pm-page-title">Notifications</h1>
          <p style={{ fontSize: 14, color: "#6B7280", marginTop: 4, marginBottom: 0 }}>
            Real-time order placement and cancellation alerts ({unreadCount} unread).
          </p>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {canSend && (
            <button
              type="button"
              className="pm-btn pm-btn-primary"
              onClick={() => setComposeOpen((o) => !o)}
            >
              {composeOpen ? "Close Composer" : "+ Send Notification"}
            </button>
          )}
          <button
            type="button"
            className="pm-btn pm-btn-secondary"
            onClick={() => void loadNotifications()}
          >
            Refresh
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              className="pm-btn pm-btn-secondary"
              onClick={handleMarkAllRead}
            >
              Mark All as Read
            </button>
          )}
        </div>
      </div>

      {canSend && composeOpen && (
        <form
          onSubmit={handleSendNotification}
          className="pm-card"
          style={{
            padding: 18,
            marginBottom: 20,
            borderRadius: 12,
            border: "1px solid #e5e7eb",
            background: "#ffffff",
            display: "grid",
            gap: 12,
          }}
        >
          <div style={{ fontSize: 15, fontWeight: 800, color: "#111827" }}>
            Send Admin Notification
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
              gap: 12,
            }}
          >
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 4 }}>
                Title
              </label>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="e.g. Dispatch Priority"
                maxLength={120}
                required
                style={{ width: "100%", padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 13.5 }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 4 }}>
                Category
              </label>
              <select
                value={draftType}
                onChange={(e) => setDraftType(e.target.value as "ADMIN_ALERT" | "ORDER_ALERT" | "SYSTEM_ALERT")}
                style={{ width: "100%", padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 13.5, background: "#fff" }}
              >
                <option value="ADMIN_ALERT">Admin Alert</option>
                <option value="ORDER_ALERT">Order Alert</option>
                <option value="SYSTEM_ALERT">System Alert</option>
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 4 }}>
                Order ID (optional)
              </label>
              <input
                type="text"
                value={draftOrderId}
                onChange={(e) => setDraftOrderId(e.target.value)}
                placeholder="e.g. ORD-..."
                maxLength={80}
                style={{ width: "100%", padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 13.5 }}
              />
            </div>
          </div>
          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 4 }}>
              Message
            </label>
            <textarea
              value={draftMessage}
              onChange={(e) => setDraftMessage(e.target.value)}
              placeholder="Write a concise operational message without private customer details..."
              maxLength={500}
              rows={2}
              required
              style={{ width: "100%", padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 13.5, resize: "vertical" }}
            />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button
              type="button"
              className="pm-btn pm-btn-secondary"
              onClick={() => setComposeOpen(false)}
              disabled={sending}
            >
              Cancel
            </button>
            <button type="submit" className="pm-btn pm-btn-primary" disabled={sending}>
              {sending ? "Sending..." : "Send Notification"}
            </button>
          </div>
        </form>
      )}

      {/* Filter Tabs */}
      <div className="pm-card" style={{ padding: "12px 16px", marginBottom: 18, display: "flex", gap: 8, flexWrap: "wrap" }}>
        {(
          [
            { key: "all", label: `All (${notifications.length})` },
            { key: "unread", label: `Unread (${unreadCount})` },
            { key: "read", label: `Read (${notifications.length - unreadCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`pm-btn ${filter === tab.key ? "pm-btn-primary" : "pm-btn-secondary"}`}
            style={{ padding: "7px 14px", fontSize: 13, borderRadius: 9999 }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="pm-card" style={{ padding: 36, textAlign: "center", color: "#6B7280" }}>
          Loading notifications...
        </div>
      ) : error ? (
        <div className="pm-card" style={{ padding: 24, color: "#DC2626", fontWeight: 600 }}>
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="pm-card" style={{ padding: 36, textAlign: "center", color: "#6B7280" }}>
          No notifications found in this view.
        </div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {filtered.map((n) => (
            <div
              key={n.notificationId}
              className="pm-card"
              style={{
                padding: 16,
                background: n.isRead ? "#FFFFFF" : "#FFF8F3",
                borderColor: n.isRead ? "#E5E7EB" : "#f5c2c7",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 14,
              }}
            >
              <div
                onClick={() => void handleOpenNotification(n)}
                style={{ flex: "1 1 320px", cursor: "pointer" }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      padding: "2px 8px",
                      borderRadius: 9999,
                      background: n.isRead ? "#F3F4F6" : "#d40027",
                      color: n.isRead ? "#6B7280" : "#FFFFFF",
                    }}
                  >
                    {n.isRead ? "Read" : "Unread"}
                  </span>
                  <span style={{ fontSize: 15, fontWeight: 800, color: "#17191C" }}>
                    {n.title}
                  </span>
                  <span style={{ fontFamily: "monospace", fontSize: 12.5, color: "#d40027", fontWeight: 700 }}>
                    {n.orderId}
                  </span>
                </div>
                <div style={{ fontSize: 13.5, color: "#374151", lineHeight: 1.5 }}>
                  {n.message}
                </div>
                <div style={{ fontSize: 12, color: "#6B7280", marginTop: 4 }}>
                  {formatIstFull(n.createdAt)}
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                {n.orderId && (
                  <button
                    type="button"
                    className="pm-btn pm-btn-secondary"
                    disabled={busyId === n.notificationId}
                    style={{ padding: "6px 12px", fontSize: 12.5 }}
                    onClick={() => void handleOpenNotification(n)}
                  >
                    View Order
                  </button>
                )}
                <button
                  type="button"
                  className="pm-btn pm-btn-secondary"
                  disabled={busyId === n.notificationId}
                  style={{ padding: "6px 12px", fontSize: 12.5 }}
                  onClick={() => void handleToggleRead(n, !n.isRead)}
                >
                  {n.isRead ? "Mark as Unread" : "Mark as Read"}
                </button>
                {canSend && (
                  <button
                    type="button"
                    className="pm-btn pm-btn-secondary"
                    disabled={busyId === n.notificationId}
                    style={{ padding: "6px 12px", fontSize: 12.5, color: "#DC2626", borderColor: "#FECACA" }}
                    onClick={() => void handleDelete(n.notificationId)}
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
