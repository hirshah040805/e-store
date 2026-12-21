"use client"

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"

const GUIDES = {
  cleaning: {
    tip: "Choose 600 GSM Coral Fleece for plush dusting and dashboards, or 360 GSM Smart Clean Towels for everyday spills and multi-room cleaning.",
    cards: [
      {
        title: "Coral Fleece Cloths",
        points: [
          "Two 40 × 60 cm 600 GSM velvet microfiber cloths",
          "Blue and lilac — one for home, one for car",
          "Soft touch for dashboards and larger surfaces",
        ],
        href: "/products/coral-fleece",
        img: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797846995/claspo/ref_migrated/0.webp",
      },
      {
        title: "Smart Clean Towels",
        points: [
          "Four 40 × 40 cm 360 GSM charcoal microfiber towels",
          "Ideal for wiping counters, glass, and drying",
          "Machine washable for everyday reuse",
        ],
        href: "/products/smart-clean-towels",
        img: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797847030/claspo/ref_migrated/1.webp",
      },
    ],
  },
  storage: {
    tip: "Pick Vacuum Storage Bags for home bedding and seasonal closets, or Travel Edition with luggage tags for suitcase packing.",
    cards: [
      {
        title: "Vacuum Storage Bags",
        points: [
          "2 jumbo, 2 medium, and 1 small reusable bag",
          "Manual hand pump included — no vacuum needed",
          "Built for putting away bedding and seasonal clothes",
        ],
        href: "/products/vacuum-storage-bags",
        img: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797847161/claspo/ref_migrated/2.webp",
      },
      {
        title: "Travel Edition Vacuum Bags",
        points: [
          "5 bags in three sizes + portable manual pump",
          "Includes luggage tags for easy suitcase identification",
          "Built for packing bulky clothes on trips",
        ],
        href: "/products/travel-edition",
        img: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797847817/claspo/ref_migrated/5.webp",
      },
    ],
  },
}

export default function BuyingGuide() {
  const [tab, setTab] = useState<"cleaning" | "storage">("cleaning")
  const active = GUIDES[tab]

  return (
    <section id="guide" style={{ background: "#ffffff", padding: "64px 0" }}>
      <div className="W">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            marginBottom: 16,
          }}
        >
          <h2
            style={{
              fontSize: "clamp(24px, 3vw, 32px)",
              fontWeight: 800,
              letterSpacing: "-0.02em",
              color: "#211c1d",
              margin: 0,
            }}
          >
            Buying Guide
          </h2>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => setTab("cleaning")}
              style={{
                padding: "9px 18px",
                borderRadius: 6,
                fontSize: 13.5,
                fontWeight: 700,
                background: tab === "cleaning" ? "#d40027" : "#fff4f5",
                color: tab === "cleaning" ? "#ffffff" : "#211c1d",
              }}
            >
              Cleaning cloths
            </button>
            <button
              type="button"
              onClick={() => setTab("storage")}
              style={{
                padding: "9px 18px",
                borderRadius: 6,
                fontSize: 13.5,
                fontWeight: 700,
                background: tab === "storage" ? "#d40027" : "#fff4f5",
                color: tab === "storage" ? "#ffffff" : "#211c1d",
              }}
            >
              Vacuum bags
            </button>
          </div>
        </div>

        <p style={{ fontSize: 15, color: "#51463f", maxWidth: 680, lineHeight: 1.6, marginBottom: 28 }}>
          {active.tip}
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))",
            gap: 22,
          }}
        >
          {active.cards.map((card) => (
            <div
              key={card.title}
              style={{
                background: "#fff4f5",
                borderRadius: 18,
                padding: "26px 26px 24px",
                display: "flex",
                flexDirection: "column",
                gap: 18,
              }}
            >
              <div style={{ display: "flex", gap: 18, alignItems: "center" }}>
                <div
                  style={{
                    position: "relative",
                    width: 84,
                    height: 84,
                    borderRadius: 12,
                    background: "#ffffff",
                    overflow: "hidden",
                    flexShrink: 0,
                  }}
                >
                  <Image src={card.img} alt={card.title} fill unoptimized sizes="90px" style={{ objectFit: "contain", padding: 8 }} />
                </div>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: "#211c1d", margin: 0, lineHeight: 1.3 }}>
                  {card.title}
                </h3>
              </div>

              <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: 8, margin: 0, padding: 0 }}>
                {card.points.map((pt) => (
                  <li key={pt} style={{ fontSize: 14, color: "#51463f", display: "flex", gap: 8, alignItems: "flex-start" }}>
                    <span style={{ color: "#d40027", fontWeight: 800 }}>•</span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>

              <div style={{ marginTop: "auto", paddingTop: 6 }}>
                <Link
                  href={card.href}
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: "#211c1d",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <span>View product</span>
                  <span>&rarr;</span>
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
