"use client"

import Link from "next/link"
import { useState } from "react"
import { formatPrice } from "@/lib/format"
import { getFreeShippingProgress } from "@/lib/shipping"

function TruckIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <rect x="1" y="3" width="15" height="13" />
      <polygon points="16 8 20 8 23 11 23 16 16 16 8" />
      <circle cx="5.5" cy="18.5" r="2.5" />
      <circle cx="18.5" cy="18.5" r="2.5" />
    </svg>
  )
}

interface FreeShippingBannerProps {
  variant: "floating" | "cart" | "checkout"
  eligibleAmount?: number
}

export default function FreeShippingBanner({ variant, eligibleAmount }: FreeShippingBannerProps) {
  const [dismissed, setDismissed] = useState(false)
  const progress = getFreeShippingProgress(eligibleAmount ?? 0)

  if (variant === "floating") {
    if (dismissed) return null

    return (
      <div
        role="region"
        aria-label="Free shipping promotion"
        style={{
          width: "100%",
          background: "linear-gradient(90deg, #d40027 0%, #ac081b 100%)",
          color: "#FFFFFF",
          padding: "9px 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
          position: "relative",
        }}
      >
        <Link
          href="/products"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            color: "#FFFFFF",
            textDecoration: "none",
            fontFamily: "var(--font-sora), sans-serif",
            fontSize: "clamp(11.5px, 2.6vw, 13px)",
            fontWeight: 700,
            letterSpacing: "0.04em",
            lineHeight: 1.25,
            textAlign: "center",
          }}
        >
          <TruckIcon size={16} />
          <span>FREE SHIPPING ON ALL ORDERS OF ₹899 &amp; ABOVE!</span>
        </Link>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss free shipping announcement"
          style={{
            background: "rgba(255, 255, 255, 0.2)",
            border: "none",
            color: "#FFFFFF",
            width: 22,
            height: 22,
            borderRadius: "50%",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            fontSize: 14,
            lineHeight: 1,
            flexShrink: 0,
          }}
        >
          ×
        </button>
      </div>
    )
  }

  if (variant === "cart") {
    const unlocked = progress.isFreeShipping
    return (
      <div
        role="note"
        aria-label="Free shipping progress"
        style={{
          marginBottom: 28,
          padding: "16px 22px",
          borderRadius: 12,
          background: unlocked ? "#f0fdf4" : "#fff4f5",
          border: `2px solid ${unlocked ? "#16a34a" : "#d40027"}`,
          boxShadow: unlocked ? "0 4px 14px rgba(22, 163, 74, 0.12)" : "0 4px 14px rgba(212, 0, 39, 0.12)",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              background: unlocked ? "#16a34a" : "#d40027",
              color: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <TruckIcon size={20} />
          </div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <div
              style={{
                fontFamily: "var(--font-sora), sans-serif",
                fontSize: "clamp(15px, 2vw, 18px)",
                fontWeight: 800,
                color: unlocked ? "#15803d" : "#ac081b",
                lineHeight: 1.3,
              }}
            >
              {unlocked ? (
                "Congratulations! You've unlocked FREE delivery!"
              ) : (
                <>
                  Add <span style={{ textDecoration: "underline" }}>{formatPrice(progress.remainingAmount)}</span> more (including GST) to unlock <span>FREE delivery!</span>
                </>
              )}
            </div>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: "#303638", marginTop: 2 }}>
              {unlocked
                ? `Eligible order value (${formatPrice(progress.eligibleAmount)}) qualifies for FREE delivery (₹${progress.threshold}+).`
                : `Progress: ${formatPrice(progress.eligibleAmount)} of ${formatPrice(progress.threshold)} (incl. GST, before discounts)`}
            </div>
          </div>
        </div>
        <div
          aria-hidden="true"
          style={{
            width: "100%",
            height: 8,
            borderRadius: 999,
            background: unlocked ? "#bbf7d0" : "#fecdd3",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${progress.progressPercent}%`,
              height: "100%",
              background: unlocked ? "#16a34a" : "#d40027",
              borderRadius: 999,
              transition: "width 0.25s ease",
            }}
          />
        </div>
      </div>
    )
  }

  const unlocked = progress.isFreeShipping
  return (
    <div
      role="note"
      aria-label="Free shipping progress"
      style={{
        marginBottom: 18,
        padding: "12px 14px",
        borderRadius: 10,
        background: unlocked ? "#f0fdf4" : "#fff4f5",
        border: `1.5px solid ${unlocked ? "#16a34a" : "#d40027"}`,
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span
          style={{
            width: 30,
            height: 30,
            borderRadius: 8,
            background: unlocked ? "#16a34a" : "#d40027",
            color: "#FFFFFF",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <TruckIcon size={16} />
        </span>
        <span
          style={{
            fontFamily: "var(--font-sora), sans-serif",
            fontSize: "clamp(13px, 1.3vw, 14.5px)",
            fontWeight: 800,
            color: unlocked ? "#15803d" : "#ac081b",
            lineHeight: 1.35,
          }}
        >
          {unlocked ? (
            "Congratulations! You've unlocked FREE delivery!"
          ) : (
            <>
              Add <span style={{ textDecoration: "underline" }}>{formatPrice(progress.remainingAmount)}</span> more (including GST) to unlock FREE delivery!
            </>
          )}
        </span>
      </div>
      <div
        aria-hidden="true"
        style={{
          width: "100%",
          height: 6,
          borderRadius: 999,
          background: unlocked ? "#bbf7d0" : "#fecdd3",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${progress.progressPercent}%`,
            height: "100%",
            background: unlocked ? "#16a34a" : "#d40027",
            borderRadius: 999,
            transition: "width 0.25s ease",
          }}
        />
      </div>
    </div>
  )
}
