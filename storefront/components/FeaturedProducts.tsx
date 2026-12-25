"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import ProductCard from "@/components/ProductCard"
import type { Product } from "@/lib/sheets"
import type { HomepageProductCardData } from "@/lib/db/manage-sections"

interface FeaturedProductsProps {
  products?: Product[]
  cardConfigs?: HomepageProductCardData[]
}

export default function FeaturedProducts({ products = [], cardConfigs }: FeaturedProductsProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("All")
  const [sortBy, setSortBy] = useState<string>("featured")

  const configuredProducts = useMemo(() => {
    if (cardConfigs === undefined) return products
    const productMap = new Map<string, Product>()
    for (const p of products) {
      const key = (p.productId || p.id || "").trim()
      if (key) productMap.set(key, p)
    }
    const ordered: Product[] = []
    for (const cfg of cardConfigs) {
      const match = productMap.get(cfg.productId)
      if (match) ordered.push(match)
    }
    return ordered
  }, [products, cardConfigs])

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const p of configuredProducts) {
      const cat = (p.category || "").trim()
      if (cat) set.add(cat)
    }
    return ["All", ...Array.from(set)]
  }, [configuredProducts])

  const displayList = useMemo(() => {
    const filtered =
      selectedCategory === "All"
        ? configuredProducts
        : configuredProducts.filter((p) => (p.category || "").trim() === selectedCategory)

    const sorted = [...filtered]
    if (sortBy === "price-low") {
      sorted.sort((a, b) => (Number(a.discountPrice || a.price) || 0) - (Number(b.discountPrice || b.price) || 0))
    } else if (sortBy === "price-high") {
      sorted.sort((a, b) => (Number(b.discountPrice || b.price) || 0) - (Number(a.discountPrice || a.price) || 0))
    }
    return sorted.slice(0, 6)
  }, [configuredProducts, selectedCategory, sortBy])

  return (
    <section id="shop" className="ref-shop-section">
      <div className="ref-shop-inner">
        {/* Top Bar: Heading + Sort */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            marginBottom: 20,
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
            All Products
          </h2>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <label htmlFor="home-sort-by" style={{ fontSize: 13.5, fontWeight: 600, color: "#51463f" }}>
              Sort by
            </label>
            <select
              id="home-sort-by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              style={{
                padding: "9px 14px",
                borderRadius: 6,
                border: "1px solid #eadfe0",
                background: "#ffffff",
                color: "#211c1d",
                fontSize: 13.5,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <option value="featured">Featured</option>
              <option value="price-low">Price low to high</option>
              <option value="price-high">Price high to low</option>
            </select>
          </div>
        </div>

        {/* Category Filter Pills */}
        {categories.length > 1 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 28 }}>
            {categories.map((cat) => {
              const active = selectedCategory === cat
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  style={{
                    padding: "8px 16px",
                    borderRadius: 6,
                    fontSize: 13.5,
                    fontWeight: 700,
                    border: active ? "1px solid #d40027" : "1px solid #eadfe0",
                    background: active ? "#d40027" : "#ffffff",
                    color: active ? "#ffffff" : "#211c1d",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  {cat}
                </button>
              )
            })}
          </div>
        )}

        {/* Product Grid */}
        {displayList.length === 0 ? (
          <div style={{ textAlign: "center", padding: "48px 20px", color: "#51463f", fontSize: 15 }}>
            No products available right now. Check back soon!
          </div>
        ) : (
          <div className="ref-shop-grid">
            {displayList.map((p, idx) => (
              <ProductCard key={p.handle || p.id} product={p} index={idx} />
            ))}
          </div>
        )}

        <div style={{ textAlign: "center", marginTop: 36 }}>
          <Link
            href="/products"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              background: "#e11024",
              color: "#ffffff",
              padding: "12px 26px",
              borderRadius: 6,
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            <span>View Full Catalog</span>
            <span>&rarr;</span>
          </Link>
        </div>
      </div>

      <style jsx>{`
        .ref-shop-section {
          background: #fff8f8;
          padding: 32px max(4.8%, calc((100vw - 1550px) / 2)) 55px;
        }
        .ref-shop-inner {
          width: 100%;
        }
        .ref-shop-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 22px;
        }
        @media (max-width: 850px) {
          .ref-shop-section {
            padding: 22px 3% 28px;
          }
          .ref-shop-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
          }
        }
      `}</style>
    </section>
  )
}
