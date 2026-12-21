"use client"

import Link from "next/link"
import Image from "next/image"
import { useMemo } from "react"
import type { Product } from "@/lib/sheets"
import { DEFAULT_CLASPO_CATEGORIES, slugifyCategory } from "@/lib/categories"

interface CategoryShowcaseProps {
  products?: Product[]
}

export default function CategoryShowcase({ products = [] }: CategoryShowcaseProps) {
  const shortcuts = useMemo(() => {
    const items: { label: string; href: string; img: string; count: number }[] = []
    const seenCat = new Set<string>()

    for (const p of products) {
      const cat = (p.category || "").trim()
      if (!cat || seenCat.has(cat)) continue
      seenCat.add(cat)
      const fallback = DEFAULT_CLASPO_CATEGORIES.find(
        (c) => c.name.toLowerCase() === cat.toLowerCase()
      )
      const img =
        p.primaryImage ||
        (p.imageUrl ? p.imageUrl.split(",")[0]?.trim() : "") ||
        fallback?.imageUrl ||
        ""
      const count = products.filter((x) => (x.category || "").trim() === cat).length
      items.push({
        label: cat,
        href: `/products?category=${encodeURIComponent(fallback?.slug || slugifyCategory(cat))}`,
        img,
        count,
      })
    }

    // Also include individual product shortcuts if fewer than 4 categories so the row feels balanced
    for (const p of products) {
      if (items.length >= 6) break
      const img = p.primaryImage || (p.imageUrl ? p.imageUrl.split(",")[0]?.trim() : "") || ""
      const slug = p.handle || p.slug || p.id
      if (!slug || !img) continue
      if (!items.some((i) => i.href === `/products/${encodeURIComponent(slug)}`)) {
        items.push({
          label: p.name.length > 26 ? `${p.name.slice(0, 24)}…` : p.name,
          href: `/products/${encodeURIComponent(slug)}`,
          img,
          count: 1,
        })
      }
    }

    return items
  }, [products])

  if (shortcuts.length === 0) return null

  return (
    <section id="shortcuts" style={{ background: "#ffffff", padding: "52px 0" }}>
      <div className="W">
        <h2
          style={{
            textAlign: "center",
            fontSize: "clamp(22px, 2.8vw, 30px)",
            fontWeight: 800,
            letterSpacing: "-0.02em",
            color: "#211c1d",
            marginBottom: 34,
          }}
        >
          Shop by Product
        </h2>

        <div
          style={{
            maxWidth: 1160,
            margin: "0 auto",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: "clamp(18px, 3vw, 36px)",
          }}
        >
          {shortcuts.map((item) => (
            <Link
              key={item.href + item.label}
              href={item.href}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 12,
                width: "clamp(112px, 14vw, 158px)",
                textAlign: "center",
                textDecoration: "none",
                color: "#211c1d",
                transition: "transform 0.2s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-4px)"
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)"
              }}
            >
              <div
                style={{
                  position: "relative",
                  width: "clamp(96px, 12vw, 148px)",
                  height: "clamp(96px, 12vw, 148px)",
                  borderRadius: "50%",
                  border: "1px solid #e9dcd4",
                  background: "#fff8f8",
                  overflow: "hidden",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {item.img && (
                  <Image
                    src={item.img}
                    alt={item.label}
                    fill
                    unoptimized
                    sizes="160px"
                    style={{ objectFit: "contain", padding: 14 }}
                  />
                )}
              </div>
              <span
                style={{
                  fontSize: 13.5,
                  fontWeight: 700,
                  color: "#211c1d",
                  lineHeight: 1.3,
                }}
              >
                {item.label}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
