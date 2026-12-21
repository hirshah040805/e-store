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
  const categories = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string
        slug: string
        count: number
        imageUrl: string
        description: string
        badge: string
      }
    >()

    for (const p of products) {
      const name = (p.category || "").trim()
      if (!name) continue
      const existing = map.get(name)
      const fallbackMeta = DEFAULT_CLASPO_CATEGORIES.find(
        (c) => c.name.toLowerCase() === name.toLowerCase()
      )
      const productImg =
        p.primaryImage ||
        (p.imageUrl ? p.imageUrl.split(",")[0]?.trim() : "") ||
        fallbackMeta?.imageUrl ||
        ""

      if (existing) {
        existing.count += 1
        if (!existing.imageUrl && productImg) existing.imageUrl = productImg
      } else {
        map.set(name, {
          name,
          slug: fallbackMeta?.slug || slugifyCategory(name),
          count: 1,
          imageUrl: productImg,
          description:
            fallbackMeta?.description ||
            `Explore ${name} essentials crafted for everyday convenience.`,
          badge: fallbackMeta?.badge || "Collection",
        })
      }
    }

    return Array.from(map.values())
  }, [products])

  if (categories.length === 0) return null

  return (
    <section
      style={{
        background: "#FAFAFA",
        padding: "64px 0",
        borderBottom: "1px solid #E5E5E5",
      }}
    >
      <div style={{ maxWidth: 1360, margin: "0 auto", padding: "0 24px" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 16,
            marginBottom: 36,
          }}
        >
          <div>
            <div
              style={{
                display: "inline-block",
                background: "#FFF0E5",
                color: "#D9570A",
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                padding: "5px 12px",
                borderRadius: 4,
                border: "1px solid rgba(243, 107, 18, 0.25)",
                marginBottom: 10,
              }}
            >
              Shop by Category
            </div>
            <h2
              style={{
                fontFamily: "var(--font-sora), sans-serif",
                fontSize: "clamp(24px, 3.2vw, 34px)",
                fontWeight: 800,
                letterSpacing: "-0.02em",
                color: "#17191C",
                margin: 0,
              }}
            >
              Curated Everyday Categories
            </h2>
          </div>

          <Link
            href="/products"
            style={{
              fontSize: 14,
              fontWeight: 700,
              color: "#F36B12",
              textDecoration: "none",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <span>View All Products</span>
            <span>&rarr;</span>
          </Link>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(290px, 100%), 1fr))",
            gap: 24,
          }}
        >
          {categories.map((cat) => (
            <Link
              key={cat.slug}
              href={`/products?category=${encodeURIComponent(cat.slug)}`}
              style={{
                background: "#FFFFFF",
                border: "1px solid #E5E5E5",
                borderRadius: 14,
                overflow: "hidden",
                textDecoration: "none",
                display: "flex",
                flexDirection: "column",
                boxShadow: "0 2px 10px rgba(0, 0, 0, 0.03)",
                transition: "transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-4px)"
                e.currentTarget.style.borderColor = "#F36B12"
                e.currentTarget.style.boxShadow = "0 10px 26px rgba(243, 107, 18, 0.12)"
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)"
                e.currentTarget.style.borderColor = "#E5E5E5"
                e.currentTarget.style.boxShadow = "0 2px 10px rgba(0, 0, 0, 0.03)"
              }}
            >
              <div
                style={{
                  position: "relative",
                  width: "100%",
                  height: 200,
                  background: "#F9FAFB",
                  borderBottom: "1px solid #F0F0F0",
                }}
              >
                {cat.imageUrl && (
                  <Image
                    src={cat.imageUrl}
                    alt={cat.name}
                    fill
                    unoptimized
                    sizes="(max-width: 768px) 100vw, 33vw"
                    style={{ objectFit: "contain", padding: 18 }}
                  />
                )}
                <span
                  style={{
                    position: "absolute",
                    top: 12,
                    left: 12,
                    background: "#17191C",
                    color: "#FFFFFF",
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "4px 10px",
                    borderRadius: 9999,
                  }}
                >
                  {cat.count} {cat.count === 1 ? "Product" : "Products"}
                </span>
              </div>

              <div style={{ padding: "20px 22px 22px", display: "flex", flexDirection: "column", flex: 1 }}>
                <div
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: "#F36B12",
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    marginBottom: 6,
                  }}
                >
                  {cat.badge}
                </div>
                <h3
                  style={{
                    fontFamily: "var(--font-sora), sans-serif",
                    fontSize: 18,
                    fontWeight: 800,
                    color: "#17191C",
                    marginBottom: 8,
                  }}
                >
                  {cat.name}
                </h3>
                <p
                  style={{
                    fontSize: 13.5,
                    color: "#6B7280",
                    lineHeight: 1.55,
                    marginBottom: 16,
                    flex: 1,
                  }}
                >
                  {cat.description}
                </p>
                <div
                  style={{
                    fontSize: 13.5,
                    fontWeight: 700,
                    color: "#F36B12",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <span>Browse Category</span>
                  <span>&rarr;</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
