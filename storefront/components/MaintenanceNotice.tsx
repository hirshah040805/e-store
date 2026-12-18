/**
 * Temporary pre-launch maintenance notice shown at the top of the Home page.
 * To remove at final launch: set SHOW_MAINTENANCE_NOTICE = false (or set
 * NEXT_PUBLIC_MAINTENANCE_NOTICE=false in Vercel), or remove <MaintenanceNotice /> from app/(store)/page.tsx.
 */
const SHOW_MAINTENANCE_NOTICE = true

export default function MaintenanceNotice() {
  if (!SHOW_MAINTENANCE_NOTICE || process.env.NEXT_PUBLIC_MAINTENANCE_NOTICE === "false") {
    return null
  }

  return (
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
                Site Under Maintenance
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
                We are finalizing our systems for an even smoother shopping experience. For any assistance, reach us at{" "}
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
  )
}
