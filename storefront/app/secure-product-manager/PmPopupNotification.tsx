"use client"

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { usePathname, useRouter } from "next/navigation"

export type PmNotificationType = "success" | "error" | "warning" | "info"

export interface PmNotificationAction {
  label: string
  onClick: () => void
}

export interface PmNotificationOptions {
  type: PmNotificationType
  title?: string
  message: string
  timestamp?: string
  durationMs?: number
  requireAction?: boolean
  action?: PmNotificationAction
  dedupeKey?: string
}

interface PmNotificationItem extends PmNotificationOptions {
  id: string
}

interface PmNotificationContextValue {
  notify: (options: PmNotificationOptions) => void
  success: (message: string, title?: string) => void
  error: (message: string, options?: Omit<PmNotificationOptions, "type" | "message">) => void
  warning: (message: string, title?: string) => void
  info: (message: string, title?: string) => void
  dismiss: (id?: string) => void
}

const PmNotificationContext = createContext<PmNotificationContextValue | null>(null)

const TYPE_STYLES: Record<
  PmNotificationType,
  { accent: string; bg: string; border: string; defaultTitle: string }
> = {
  success: {
    accent: "#16A34A",
    bg: "#ECFDF5",
    border: "#BBF7D0",
    defaultTitle: "Success",
  },
  error: {
    accent: "#DC2626",
    bg: "#FEF2F2",
    border: "#FECACA",
    defaultTitle: "Error",
  },
  warning: {
    accent: "#D97706",
    bg: "#FFFBEB",
    border: "#FDE68A",
    defaultTitle: "Warning",
  },
  info: {
    accent: "#2563EB",
    bg: "#EFF6FF",
    border: "#BFDBFE",
    defaultTitle: "Notification",
  },
}

function NotificationIcon({ type }: { type: PmNotificationType }) {
  const color = TYPE_STYLES[type].accent
  if (type === "success") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    )
  }
  if (type === "error") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="15" y1="9" x2="9" y2="15" />
        <line x1="9" y1="9" x2="15" y2="15" />
      </svg>
    )
  }
  if (type === "warning") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    )
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  )
}

function formatToastTime(iso?: string): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })
}

export function PmNotificationProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [items, setItems] = useState<PmNotificationItem[]>([])
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const seenNotifIdsRef = useRef<Set<string>>(new Set())
  const initializedPollRef = useRef(false)

  const dismiss = useCallback((id?: string) => {
    if (!id) {
      timersRef.current.forEach((t) => clearTimeout(t))
      timersRef.current.clear()
      setItems([])
      return
    }
    const timer = timersRef.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setItems((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const notify = useCallback(
    (options: PmNotificationOptions) => {
      const cleanMessage = (options.message || "").trim()
      if (!cleanMessage) return

      const id = `pm_notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
      const dedupeKey = options.dedupeKey || `${options.type}:${options.title || ""}:${cleanMessage}`

      let added = false
      setItems((prev) => {
        const exists = prev.some(
          (t) => (t.dedupeKey || `${t.type}:${t.title || ""}:${t.message}`) === dedupeKey
        )
        if (exists) return prev
        added = true
        const next = [...prev, { ...options, message: cleanMessage, dedupeKey, id }]
        return next.slice(-5)
      })

      if (!added) return

      if (!options.requireAction) {
        const duration =
          options.durationMs !== undefined
            ? options.durationMs
            : options.type === "error"
              ? 5000
              : options.type === "warning"
                ? 6500
                : 4500

        if (duration > 0) {
          const existingTimer = timersRef.current.get(id)
          if (existingTimer) clearTimeout(existingTimer)
          const timer = setTimeout(() => {
            dismiss(id)
          }, duration)
          timersRef.current.set(id, timer)
        }
      }
    },
    [dismiss]
  )

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => clearTimeout(t))
      timersRef.current.clear()
    }
  }, [])

  // Poll for newly created admin notifications in real time (without page refresh)
  useEffect(() => {
    if (!pathname?.startsWith("/secure-product-manager")) return

    let active = true
    const checkUnread = async () => {
      if (!active || document.visibilityState === "hidden") return
      try {
        const res = await fetch("/api/product-manager/notifications?status=unread&limit=5", {
          cache: "no-store",
        })
        if (!res.ok) return
        const data = await res.json().catch(() => null)
        const list = Array.isArray(data?.notifications) ? data.notifications : []

        if (!initializedPollRef.current) {
          for (const n of list) {
            if (n?.notificationId) seenNotifIdsRef.current.add(n.notificationId)
          }
          initializedPollRef.current = true
          return
        }

        for (const n of list) {
          if (!n?.notificationId || seenNotifIdsRef.current.has(n.notificationId)) continue
          seenNotifIdsRef.current.add(n.notificationId)

          const dest =
            n.type === "CANCELLATION_REQUESTED"
              ? "/secure-product-manager/returns"
              : n.orderId
                ? `/secure-product-manager/orders/${encodeURIComponent(n.orderId)}`
                : "/secure-product-manager/notifications"

          const toastType: PmNotificationType =
            n.type === "ORDER_CANCELLED" || n.type === "CANCELLATION_REQUESTED"
              ? "warning"
              : n.type === "ORDER_PLACED" || n.type === "ORDER_ALERT"
                ? "success"
                : "info"

          notify({
            type: toastType,
            title: n.title || "Admin Notification",
            message: n.message || "",
            timestamp: n.createdAt,
            durationMs: 8000,
            dedupeKey: `db:${n.notificationId}`,
            action: {
              label: n.orderId ? "View Order" : "Open",
              onClick: () => {
                fetch("/api/product-manager/notifications", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ notificationId: n.notificationId, isRead: true }),
                }).catch(() => {})
                router.push(dest)
              },
            },
          })
        }
      } catch {
        // Ignore transient network errors during background poll
      }
    }

    void checkUnread()
    const interval = setInterval(() => void checkUnread(), 15_000)
    const onUpdated = () => void checkUnread()
    window.addEventListener("pm-notifications-updated", onUpdated)

    return () => {
      active = false
      clearInterval(interval)
      window.removeEventListener("pm-notifications-updated", onUpdated)
    }
  }, [pathname, notify, router])

  const success = useCallback(
    (message: string, title?: string) => {
      notify({ type: "success", message, title })
    },
    [notify]
  )

  const error = useCallback(
    (message: string, options?: Omit<PmNotificationOptions, "type" | "message">) => {
      notify({ type: "error", message, ...options })
    },
    [notify]
  )

  const warning = useCallback(
    (message: string, title?: string) => {
      notify({ type: "warning", message, title })
    },
    [notify]
  )

  const info = useCallback(
    (message: string, title?: string) => {
      notify({ type: "info", message, title })
    },
    [notify]
  )

  const value = useMemo(
    () => ({ notify, success, error, warning, info, dismiss }),
    [notify, success, error, warning, info, dismiss]
  )

  return (
    <PmNotificationContext.Provider value={value}>
      {children}

      {items.length > 0 && (
        <div
          aria-live="polite"
          aria-atomic="false"
          style={{
            position: "fixed",
            bottom: 20,
            right: 20,
            zIndex: 9999,
            display: "flex",
            flexDirection: "column-reverse",
            gap: 10,
            width: "min(380px, calc(100vw - 24px))",
            pointerEvents: "none",
          }}
        >
          {items.map((item) => {
            const styleMeta = TYPE_STYLES[item.type]
            const timeLabel = formatToastTime(item.timestamp)

            return (
              <div
                key={item.id}
                role={item.type === "error" ? "alert" : "status"}
                style={{
                  pointerEvents: "auto",
                  background: "#FFFFFF",
                  borderRadius: 12,
                  border: `1px solid ${styleMeta.border}`,
                  borderLeft: `4px solid ${styleMeta.accent}`,
                  boxShadow: "0 12px 28px rgba(15, 23, 42, 0.16)",
                  padding: "12px 14px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 8,
                      background: styleMeta.bg,
                      display: "grid",
                      placeItems: "center",
                      flexShrink: 0,
                    }}
                  >
                    <NotificationIcon type={item.type} />
                  </div>

                  <div
                    onClick={() => {
                      if (item.action) {
                        const fn = item.action.onClick
                        dismiss(item.id)
                        fn()
                      }
                    }}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      cursor: item.action ? "pointer" : "default",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        marginBottom: 2,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 13.5,
                          fontWeight: 800,
                          color: "#111827",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {item.title || styleMeta.defaultTitle}
                      </span>
                      {timeLabel && (
                        <span style={{ fontSize: 11, color: "#6B7280", whiteSpace: "nowrap" }}>
                          {timeLabel}
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: 12.5,
                        lineHeight: 1.45,
                        color: "#374151",
                        wordBreak: "break-word",
                      }}
                    >
                      {item.message}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => dismiss(item.id)}
                    aria-label="Close notification"
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#6B7280",
                      cursor: "pointer",
                      padding: "2px 4px",
                      lineHeight: 1,
                      fontSize: 17,
                      borderRadius: 4,
                      flexShrink: 0,
                    }}
                  >
                    ×
                  </button>
                </div>

                {item.action && (
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      onClick={() => {
                        const fn = item.action?.onClick
                        dismiss(item.id)
                        fn?.()
                      }}
                      style={{
                        padding: "5px 11px",
                        borderRadius: 6,
                        border: `1px solid ${styleMeta.border}`,
                        background: styleMeta.bg,
                        color: styleMeta.accent,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {item.action.label} →
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </PmNotificationContext.Provider>
  )
}

export function usePmNotification(): PmNotificationContextValue {
  const ctx = useContext(PmNotificationContext)
  if (!ctx) {
    throw new Error("usePmNotification must be used inside PmNotificationProvider")
  }
  return ctx
}
