"use client"

const FAQS = [
  {
    q: "What does GSM mean for a cleaning cloth?",
    a: "GSM means grams per square metre. It tells you how dense and absorbent the fabric is for its size. Our 340 GSM microfiber towels balance fast drying with scratch-free cleaning.",
  },
  {
    q: "How do I care for microfiber cloths?",
    a: "Shake out loose dust and wash separately from lint-producing fabrics. Avoid fabric softener so the microfiber loops remain absorbent.",
  },
  {
    q: "Do I need a vacuum cleaner for the storage bags?",
    a: "No. Our Vacuum Storage Bags include a manual hand pump. After sealing the double ziplock, attach the pump to the valve, remove the air, and close the cap.",
  },
  {
    q: "Do the self-adhesive wall hooks require drilling?",
    a: "No. Clean and dry the tile, glass, or smooth wall surface first, press the adhesive pad firmly to remove air bubbles, and wait a few hours before hanging heavier items.",
  },
  {
    q: "How does shipping and free delivery work?",
    a: "Orders of ₹899 and above qualify for free shipping across India. Enter your 6-digit PIN code in the cart or at checkout for live Delhivery shipping calculation.",
  },
  {
    q: "How can I track my order or request a return?",
    a: "Use the Track Order page in the header or footer with your order email, or email info@claspo.store for quick support.",
  },
]

export default function FaqSection() {
  return (
    <section id="faq" style={{ background: "#ffffff", padding: "64px 0", borderTop: "1px solid #eadfe0" }}>
      <div className="W">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))",
            gap: "36px 56px",
            alignItems: "start",
          }}
        >
          {/* Left Column */}
          <div>
            <h2
              style={{
                fontSize: "clamp(26px, 3.2vw, 34px)",
                fontWeight: 800,
                letterSpacing: "-0.02em",
                color: "#211c1d",
                marginBottom: 10,
              }}
            >
              Common Questions
            </h2>
            <p style={{ fontSize: 15, color: "#51463f", marginBottom: 14 }}>Need help choosing?</p>
            <a
              href="mailto:info@claspo.store"
              style={{
                fontSize: 14.5,
                fontWeight: 700,
                color: "#e11024",
                textDecoration: "underline",
                textUnderlineOffset: "4px",
              }}
            >
              info@claspo.store ↗
            </a>
          </div>

          {/* Right Column: Accordions */}
          <div style={{ display: "flex", flexDirection: "column" }}>
            {FAQS.map((item) => (
              <details
                key={item.q}
                style={{
                  borderBottom: "1px solid #eadfe0",
                  padding: "16px 0",
                }}
              >
                <summary
                  style={{
                    fontSize: 16,
                    fontWeight: 700,
                    color: "#211c1d",
                    cursor: "pointer",
                    listStyle: "none",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 16,
                  }}
                >
                  <span>{item.q}</span>
                  <span style={{ fontSize: 20, fontWeight: 400, color: "#51463f", flexShrink: 0 }}>+</span>
                </summary>
                <p style={{ fontSize: 14.5, color: "#51463f", lineHeight: 1.65, marginTop: 10, marginBottom: 0 }}>
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
