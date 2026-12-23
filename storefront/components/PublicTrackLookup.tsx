"use client"

import { useEffect, useState, useCallback } from "react"
import Link from "next/link"

interface PublicTrackingEvent {
  eventId: string
  eventStatus: string
  eventType: string
  eventLocation: string
  instructions: string
  eventTimestamp: string
}

interface PublicTrackingHistory {
  historyId: string
  newStatus: string
  changedAt: string
  remarks: string
}

interface PublicTrackingData {
  orderId: string
  status: string
  product: string
  courierName: string
  awbNumber: string
  trackingUrl: string
  bookingDate: string
  createdAt: string
  acceptedAt: string | null
  packingAt: string | null
  readyToShipAt: string | null
  shippingAt: string | null
  collectedAt: string | null
  shipmentEvents: PublicTrackingEvent[]
  history: PublicTrackingHistory[]
}

const PUBLIC_STEPS = [
  "Order confirmed",
  "Packed",
  "Shipped",
  "In transit",
  "Out for delivery",
  "Delivered",
] as const

function resolveStepIndex(status: string, events: PublicTrackingEvent[]): number {
  const s = (status || "").toLowerCase()
  const latestEvent = (events[0]?.eventStatus || "").toLowerCase()
  const combined = `${s} ${latestEvent}`
  if (combined.includes("delivered") || combined.includes("collected by customer")) return 5
  if (combined.includes("out for delivery")) return 4
  if (combined.includes("in transit") || combined.includes("dispatched")) return 3
  if (combined.includes("shipped") || combined.includes("shipping") || combined.includes("ready to ship")) return 2
  if (combined.includes("pack")) return 1
  return 0
}

function formatIstDateTime(iso?: string | null): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export default function PublicTrackLookup() {
  const [orderId, setOrderId] = useState("")
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [tracking, setTracking] = useState<PublicTrackingData | null>(null)

  const runLookup = useCallback(async (id: string, em: string) => {
    if (!id.trim() || !em.trim()) {
      setError("Please enter both your order number and order email.")
      return
    }
    setLoading(true)
    setError("")
    try {
      const res = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: id.trim(), email: em.trim() }),
      })
      const data = await res.json()
      if (!res.ok || !data.tracking) {
        setTracking(null)
        setError(data.error || "Order not found.")
        return
      }
      setTracking(data.tracking)
    } catch {
      setError("Unable to reach tracking service. Please try again.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    const params = new URLSearchParams(window.location.search)
    const qOrder = params.get("orderId") || ""
    const qEmail = params.get("email") || ""
    if (qOrder) setOrderId(qOrder)
    if (qEmail) setEmail(qEmail)
    if (qOrder && qEmail) {
      void runLookup(qOrder, qEmail)
    }
  }, [runLookup])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void runLookup(orderId, email)
  }

  const timelineItems = tracking
    ? [
        ...tracking.shipmentEvents.map((ev) => ({
          id: ev.eventId,
          title: ev.eventStatus || ev.eventType || "Shipment update",
          time: formatIstDateTime(ev.eventTimestamp),
          location: ev.eventLocation,
          note: ev.instructions,
        })),
        ...tracking.history.map((h) => ({
          id: h.historyId,
          title: h.newStatus,
          time: formatIstDateTime(h.changedAt),
          location: "",
          note: h.remarks || `Order moved to ${h.newStatus}`,
        })),
      ]
    : []

  const activeStep = tracking ? resolveStepIndex(tracking.status, tracking.shipmentEvents) : 0
  const isCancelled = tracking ? /cancel|reject/i.test(tracking.status) : false

  return (
    <div style={{ marginBottom: 32 }}>
      {/* Lookup Card */}
      <form
        onSubmit={handleSubmit}
        style={{
          background: "#FFFFFF",
          border: "1px solid #E5E7EB",
          borderRadius: 16,
          padding: "24px 26px",
          boxShadow: "0 2px 12px rgba(0,0,0,0.03)",
          marginBottom: 20,
        }}
      >
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14, marginBottom: 16 }}>
          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 6 }}>
              Order number
            </label>
            <input
              type="text"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="From your order confirmation (e.g. ORD-...)"
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid #D1D5DB",
                fontSize: 14,
                outline: "none",
              }}
            />
          </div>
          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 6 }}>
              Order email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid #D1D5DB",
                fontSize: 14,
                outline: "none",
              }}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          style={{
            width: "100%",
            padding: "12px 20px",
            borderRadius: 9,
            border: "none",
            background: "#d40027",
            color: "#FFFFFF",
            fontWeight: 800,
            fontSize: 14.5,
            cursor: loading ? "wait" : "pointer",
            boxShadow: "0 4px 14px rgba(212, 0, 39, 0.25)",
          }}
        >
          {loading ? "Checking shipment..." : "Track shipment →"}
        </button>

        {error && (
          <div style={{ marginTop: 12, padding: "10px 14px", borderRadius: 8, background: "#FEF2F2", border: "1px solid #FECACA", color: "#B91C1C", fontSize: 13.5, fontWeight: 600 }}>
            {error}
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14, fontSize: 12.5, flexWrap: "wrap", gap: 8 }}>
          <Link href="/cubeofclarity" style={{ color: "#d40027", fontWeight: 700, textDecoration: "none" }}>
            Warranty registration &rarr;
          </Link>
          <Link href="/contact" style={{ color: "#4B5563", fontWeight: 600, textDecoration: "none" }}>
            Contact support &nearr;
          </Link>
        </div>
      </form>

      {/* Tracking Result Card */}
      {tracking && (
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #E5E7EB",
            borderRadius: 16,
            padding: "26px 28px",
            boxShadow: "0 4px 20px rgba(0,0,0,0.04)",
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "#6B7280", textTransform: "uppercase", marginBottom: 6 }}>
            ORDER {tracking.orderId} &middot; {tracking.product}
          </div>
          <h2 style={{ fontSize: 24, fontWeight: 900, color: "#111827", margin: "0 0 20px" }}>
            {tracking.status}
          </h2>

          {/* 6-Step Progress Bar */}
          {!isCancelled && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 8, marginBottom: 22 }}>
              {PUBLIC_STEPS.map((label, idx) => {
                const done = idx <= activeStep
                return (
                  <div key={label} style={{ textAlign: "center" }}>
                    <div
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: "50%",
                        margin: "0 auto 8px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 11,
                        fontWeight: 800,
                        background: done ? "#d40027" : "#F3F4F6",
                        color: done ? "#FFFFFF" : "#9CA3AF",
                        border: done ? "none" : "1px solid #D1D5DB",
                      }}
                    >
                      {idx < activeStep ? "✓" : idx + 1}
                    </div>
                    <div style={{ fontSize: 11, fontWeight: idx === activeStep ? 800 : 600, color: done ? "#111827" : "#9CA3AF", lineHeight: 1.25 }}>
                      {label}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Courier / Tracking Strip */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
              gap: 12,
              background: "#FFF5F6",
              border: "1px solid #FAD1D8",
              borderRadius: 10,
              padding: "14px 18px",
              marginBottom: 24,
            }}
          >
            <div>
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.08em", color: "#9F1239", textTransform: "uppercase" }}>
                Order Date
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#111827", marginTop: 3 }}>
                {formatIstDateTime(tracking.createdAt)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.08em", color: "#9F1239", textTransform: "uppercase" }}>
                Courier
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#111827", marginTop: 3 }}>
                {tracking.courierName || "CLASPO Dispatch"}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.08em", color: "#9F1239", textTransform: "uppercase" }}>
                Tracking Number
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, fontFamily: "monospace", color: "#111827", marginTop: 3 }}>
                {tracking.awbNumber || "Pending AWB"}
              </div>
            </div>
          </div>

          {/* Shipment Timeline */}
          <div style={{ fontSize: 14, fontWeight: 800, color: "#111827", marginBottom: 14 }}>
            Shipment timeline
          </div>
          {timelineItems.length === 0 ? (
            <div style={{ fontSize: 13.5, color: "#6B7280" }}>
              Order received on {formatIstDateTime(tracking.createdAt)}. Dispatch updates will appear here.
            </div>
          ) : (
            <div style={{ borderLeft: "2px solid #E5E7EB", marginLeft: 6, paddingLeft: 18 }}>
              {timelineItems.map((item, idx) => (
                <div key={`${item.id}-${idx}`} style={{ position: "relative", paddingBottom: idx === timelineItems.length - 1 ? 0 : 18 }}>
                  <span
                    style={{
                      position: "absolute",
                      left: -24,
                      top: 4,
                      width: 10,
                      height: 10,
                      borderRadius: "50%",
                      background: idx === 0 ? "#d40027" : "#9CA3AF",
                    }}
                  />
                  <div style={{ fontSize: 14, fontWeight: 800, color: "#111827" }}>{item.title}</div>
                  {item.time && <div style={{ fontSize: 12, color: "#6B7280", marginTop: 2 }}>{item.time}</div>}
                  {item.location && <div style={{ fontSize: 12.5, fontWeight: 600, color: "#374151", marginTop: 2 }}>{item.location}</div>}
                  {item.note && <div style={{ fontSize: 13, color: "#4B5563", marginTop: 3 }}>{item.note}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
