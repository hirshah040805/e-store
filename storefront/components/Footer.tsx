"use client"

import Link from "next/link"
import { DEFAULT_CLASPO_CATEGORIES } from "@/lib/categories"

export default function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  return (
    <footer
      style={{
        background: "#d40027",
        color: "#ffffff",
        paddingTop: 64,
        paddingBottom: 36,
      }}
    >
      <div className="W">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: 36,
            marginBottom: 48,
          }}
        >
          {/* Col 1: Brand */}
          <div style={{ maxWidth: 290 }}>
            <Link
              href="/"
              style={{
                display: "inline-block",
                fontFamily: "Arial, Helvetica, sans-serif",
                fontWeight: 900,
                fontSize: 28,
                letterSpacing: "0.1em",
                color: "#ffffff",
                textTransform: "uppercase",
                marginBottom: 10,
              }}
            >
              CLASPO<sup style={{ fontSize: "0.45em", verticalAlign: "super" }}>™</sup>
            </Link>
            <div style={{ fontSize: 14, color: "rgba(255,255,255,0.88)", marginBottom: 16 }}>
              Smart home solutions
            </div>
            <p style={{ fontSize: 13, color: "rgba(255,255,255,0.78)", lineHeight: 1.6, marginBottom: 14 }}>
              306, Radhe Kishan Arista, Maninagar, Ahmedabad, Gujarat - 380008
            </p>
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.88)" }}>+91 6351854283</div>
          </div>

          {/* Col 2: Shop */}
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 14, color: "#ffffff" }}>Shop</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <Link href="/products" prefetch={false} className="ref-footer-link">
                Shop All
              </Link>
              {DEFAULT_CLASPO_CATEGORIES.map((cat) => (
                <Link
                  key={cat.slug}
                  href={`/products?category=${encodeURIComponent(cat.slug)}`}
                  prefetch={false}
                  className="ref-footer-link"
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          </div>

          {/* Col 3: Explore */}
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 14, color: "#ffffff" }}>Explore</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <Link href="/#guide" prefetch={false} className="ref-footer-link">
                Buying guide
              </Link>
              <Link href="/blog" prefetch={false} className="ref-footer-link">
                Blog
              </Link>
              <Link href="/#faq" prefetch={false} className="ref-footer-link">
                FAQs
              </Link>
              <Link href="/about" prefetch={false} className="ref-footer-link">
                About Us
              </Link>
            </div>
          </div>

          {/* Col 4: Customer Care */}
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 14, color: "#ffffff" }}>Customer care</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <Link href="/track-order" prefetch={false} className="ref-footer-link">
                Track order
              </Link>
              <Link href="/return-policy" prefetch={false} className="ref-footer-link">
                Return &amp; Refund Policy
              </Link>
              <Link href="/contact" prefetch={false} className="ref-footer-link">
                Contact us
              </Link>
              <a href="mailto:info@claspo.store" className="ref-footer-link">
                info@claspo.store
              </a>
              <button
                type="button"
                onClick={scrollToTop}
                className="ref-footer-link"
                style={{ textAlign: "left", padding: 0 }}
              >
                Back to top ↑
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Legal Bar */}
        <div
          style={{
            paddingTop: 22,
            borderTop: "1px solid rgba(255, 255, 255, 0.24)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 14,
            fontSize: 13,
            color: "rgba(255, 255, 255, 0.85)",
          }}
        >
          <div>&copy; {new Date().getFullYear()} CLASPO. All rights reserved.</div>
          <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
            <Link href="/privacy" prefetch={false} className="ref-footer-link">
              Privacy Policy
            </Link>
            <Link href="/terms" prefetch={false} className="ref-footer-link">
              Terms of Service
            </Link>
            <Link href="/cookies" prefetch={false} className="ref-footer-link">
              Cookie Preferences
            </Link>
          </div>
        </div>
      </div>

      <style jsx>{`
        .ref-footer-link {
          font-size: 13.5px;
          color: rgba(255, 255, 255, 0.84);
          text-decoration: none;
          transition: opacity 0.15s ease;
        }
        .ref-footer-link:hover {
          opacity: 1;
          text-decoration: underline;
        }
      `}</style>
    </footer>
  )
}
