"use client"

import { useEffect, useState } from "react"

/**
 * Temporary pre-launch maintenance banner + front popup shown on the Home page.
 * To remove at final launch: set SHOW_MAINTENANCE_NOTICE = false (or set
 * NEXT_PUBLIC_MAINTENANCE_NOTICE=false in Vercel), or remove <MaintenanceNotice /> from app/(store)/page.tsx.
 */
const SHOW_MAINTENANCE_NOTICE = true
const DISMISS_KEY = "claspo_maintenance_notice_ack_v1"

export default function MaintenanceNotice() {
  const [popupOpen, setPopupOpen] = useState(false)

  const enabled =
    SHOW_MAINTENANCE_NOTICE && process.env.NEXT_PUBLIC_MAINTENANCE_NOTICE !== "false"

  useEffect(() => {
    if (!enabled) return
    try {
      if (!sessionStorage.getItem(DISMISS_KEY)) {
        setPopupOpen(true)
      }
    } catch {
      setPopupOpen(true)
    }
  }, [enabled])

  if (!enabled) {
    return null
  }

  const dismissPopup = () => {
    setPopupOpen(false)
    try {
      sessionStorage.setItem(DISMISS_KEY, "1")
    } catch {}
  }

  return (
    <>
      {/* ── Front Attention Popup Modal ── */}
      {popupOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="claspo-maintenance-modal-title"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(17, 24, 39, 0.72)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 99999,
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#FFFFFF",
              borderRadius: 16,
              maxWidth: 520,
              width: "100%",
              padding: "28px 28px 24px",
              boxShadow: "0 24px 60px rgba(0, 0, 0, 0.35)",
              border: "2px solid #F36B12",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: "#FFF7ED",
                  border: "1px solid #FED7AA",
                  color: "#EA580C",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>
              <div>
                <div
                  style={{
                    display: "inline-block",
                    fontSize: 10.5,
                    fontWeight: 800,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "#C2410C",
                    background: "#FFEDD5",
                    padding: "3px 9px",
                    borderRadius: 999,
                    marginBottom: 4,
                  }}
                >
                  Important Notice — Please Do Not Ignore
                </div>
                <h2
                  id="claspo-maintenance-modal-title"
                  style={{ margin: 0, fontSize: 19, fontWeight: 800, color: "#17191C", lineHeight: 1.25 }}
                >
                  Website Under Maintenance
                </h2>
              </div>
            </div>

            <p style={{ margin: "0 0 12px", fontSize: 14.5, color: "#374151", lineHeight: 1.6 }}>
              Please read this notice carefully before browsing. Our website is currently undergoing
              scheduled upgrades and pre-launch testing. <strong>Do not place any orders or make any payments</strong>{" "}
              until further official notice.
            </p>

            <div
              style={{
                padding: "12px 14px",
                background: "#FEF2F2",
                border: "1px solid #FECACA",
                borderRadius: 10,
                fontSize: 13.5,
                color: "#991B1B",
                lineHeight: 1.55,
                marginBottom: 16,
              }}
            >
              <strong>Disclaimer:</strong> Any orders placed or transactions attempted during this
              maintenance window are strictly at the user&apos;s own risk, and{" "}
              <strong>CLASPO Utilities Private Limited</strong> shall not be held responsible for any
              resulting issues, delays, or losses.
            </div>

            <p style={{ margin: "0 0 18px", fontSize: 12.5, color: "#6B7280" }}>
              For inquiries, contact{" "}
              <a href="mailto:support@claspo.store" style={{ color: "#EA580C", fontWeight: 700, textDecoration: "none" }}>
                support@claspo.store
              </a>{" "}
              or <strong style={{ color: "#17191C" }}>+91 6351854283</strong>.
            </p>

            <button
              type="button"
              onClick={dismissPopup}
              className="btn bp"
              style={{ width: "100%", justifyContent: "center" }}
            >
              I Have Read &amp; Understand
            </button>
          </div>
        </div>
      )}

      {/* ── Top Highlighted Banner ── */}
      <section
        role="alert"
        aria-label="Site Maintenance Notice"
        style={{
          paddingTop: 94,
          paddingBottom: 18,
          background: "linear-gradient(135deg, #FFF7ED 0%, #FFEDD5 100%)",
          borderBottom: "2px solid #F36B12",
        }}
      >
        <div className="W">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 14,
              padding: "16px 20px",
              background: "#FFFFFF",
              border: "1.5px solid #FDBA74",
              borderLeft: "6px solid #EA580C",
              borderRadius: 12,
              boxShadow: "0 8px 24px rgba(234, 88, 12, 0.12)",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", gap: 14, flex: "1 1 320px" }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: "#FFF7ED",
                  border: "1px solid #FED7AA",
                  color: "#EA580C",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  marginTop: 2,
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>

              <div>
                <div
                  style={{
                    display: "inline-block",
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "#C2410C",
                    background: "#FFEDD5",
                    padding: "3px 9px",
                    borderRadius: 999,
                    marginBottom: 6,
                  }}
                >
                  Site Under Maintenance — Please Do Not Ignore
                </div>
                <h2
                  style={{
                    margin: "0 0 4px",
                    fontSize: "clamp(16px, 2vw, 20px)",
                    fontWeight: 800,
                    color: "#17191C",
                    lineHeight: 1.3,
                  }}
                >
                  Our store is currently undergoing scheduled upgrades — please do not place any orders until further notice.
                </h2>
                <p style={{ margin: 0, fontSize: 13.5, color: "#4B5563", lineHeight: 1.5 }}>
                  Any orders placed during this maintenance period are at the user&apos;s own discretion;{" "}
                  <strong style={{ color: "#17191C" }}>CLASPO Utilities Private Limited</strong> will not be responsible.
                  For assistance, contact{" "}
                  <a href="mailto:support@claspo.store" style={{ color: "#EA580C", fontWeight: 700, textDecoration: "none" }}>
                    support@claspo.store
                  </a>{" "}
                  or <strong style={{ color: "#17191C" }}>+91 6351854283</strong>.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
