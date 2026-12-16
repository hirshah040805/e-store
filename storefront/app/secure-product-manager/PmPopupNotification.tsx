"use client"

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"

export type PmNotificationType = "success" | "error" | "warning" | "info"

export interface PmNotificationAction {
  label: string
  onClick: () => void
}

export interface PmNotificationOptions {
  type: PmNotificationType
  title?: string
  message: string
  durationMs?: number
  requireAction?: boolean
  action?: PmNotificationAction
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
  dismiss: () => void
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
    defaultTitle: "Action Failed",
  },
  warning: {
    accent: "#F36B12",
    bg: "#FFF7ED",
    border: "#FED7AA",
    defaultTitle: "Attention",
  },
  info: {
    accent: "#2563EB",
    bg: "#EFF6FF",
    border: "#BFDBFE",
    defaultTitle: "Information",
  },
}

function NotificationIcon({ type }: { type: PmNotificationType }) {
  const color = TYPE_STYLES[type].accent
  if (type === "success") {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    )
  }
  if (type === "error") {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="15" y1="9" x2="9" y2="15" />
        <line x1="9" y1="9" x2="15" y2="15" />
      </svg>
    )
  }
  if (type === "warning") {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    )
  }
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  )
}

export function PmNotificationProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<PmNotificationItem | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const dismiss = useCallback(() => {
    clearTimer()
    setCurrent(null)
  }, [clearTimer])

  const notify = useCallback(
    (options: PmNotificationOptions) => {
      const cleanMessage = (options.message || "").trim()
      if (!cleanMessage) return

      setCurrent((prev) => {
        if (prev && prev.type === options.type && prev.message === cleanMessage) {
          return prev
        }
        return {
          ...options,
          message: cleanMessage,
          id: `pm_notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        }
      })

      clearTimer()
      const shouldPersist = Boolean(options.requireAction || options.action)
      const duration =
        options.durationMs !== undefined
          ? options.durationMs
          : options.type === "error" || options.type === "warning"
            ? 6500
            : 4500

      if (!shouldPersist && duration > 0) {
        timerRef.current = setTimeout(() => {
          setCurrent(null)
        }, duration)
      }
    },
    [clearTimer]
  )

  useEffect(() => {
    if (!current) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [current, dismiss])

  useEffect(() => () => clearTimer(), [clearTimer])

  const value = useMemo<PmNotificationContextValue>(
    () => ({
      notify,
      success: (message, title) => notify({ type: "success", message, title }),
      error: (message, opts) => notify({ type: "error", message, ...opts }),
      warning: (message, title) => notify({ type: "warning", message, title }),
      info: (message, title) => notify({ type: "info", message, title }),
      dismiss,
    }),
    [notify, dismiss]
  )

  const styleMeta = current ? TYPE_STYLES[current.type] : null

  return (
    <PmNotificationContext.Provider value={value}>
      {children}

      {current && styleMeta && (
        <div
          role={current.type === "error" ? "alertdialog" : "status"}
          aria-live={current.type === "error" ? "assertive" : "polite"}
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10050,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            background: "rgba(17, 24, 39, 0.38)",
            backdropFilter: "blur(2px)",
          }}
          onClick={dismiss}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 440,
              background: "#FFFFFF",
              borderRadius: 16,
              border: "1px solid #E5E7EB",
              borderTop: `4px solid ${current.type === "warning" ? "#F36B12" : styleMeta.accent}`,
              boxShadow: "0 24px 48px rgba(17, 24, 39, 0.22)",
              padding: "20px 22px",
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  background: styleMeta.bg,
                  border: `1px solid ${styleMeta.border}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <NotificationIcon type={current.type} />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: 15,
                    fontWeight: 800,
                    color: "#17191C",
                    marginBottom: 4,
                  }}
                >
                  {current.title || styleMeta.defaultTitle}
                </div>
                <div
                  style={{
                    fontSize: 14,
                    lineHeight: 1.5,
                    color: "#374151",
                    wordBreak: "break-word",
                  }}
                >
                  {current.message}
                </div>
              </div>

              <button
                type="button"
                onClick={dismiss}
                aria-label="Close notification"
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#6B7280",
                  cursor: "pointer",
                  padding: 4,
                  lineHeight: 1,
                  fontSize: 20,
                  borderRadius: 6,
                }}
              >
                ×
              </button>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              {current.action && (
                <button
                  type="button"
                  onClick={() => {
                    const fn = current.action?.onClick
                    dismiss()
                    fn?.()
                  }}
                  style={{
                    padding: "8px 16px",
                    borderRadius: 8,
                    border: "1px solid #F36B12",
                    background: "#FFF7ED",
                    color: "#C2410C",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {current.action.label}
                </button>
              )}
              <button
                type="button"
                onClick={dismiss}
                style={{
                  padding: "8px 18px",
                  borderRadius: 8,
                  border: "none",
                  background: "#F36B12",
                  color: "#FFFFFF",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                OK
              </button>
            </div>
          </div>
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
