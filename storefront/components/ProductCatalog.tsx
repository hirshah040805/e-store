"use client"

import { useState, useMemo, useEffect } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import type { Product } from "@/lib/sheets"
import { slugifyCategory } from "@/lib/categories"
import ProductCard from "./ProductCard"

interface ProductCatalogProps {
  initialProducts: Product[]
  initialQuery?: string
  initialCategory?: string
  initialSort?: string
}

interface DerivedCategory {
  name: string
  slug: string
  count: number
}

export default function ProductCatalog({
  initialProducts,
  initialQuery = "",
  initialCategory = "",
  initialSort = "default",
}: ProductCatalogProps) {
  const searchParams = useSearchParams()
  const router = useRouter()

  const urlQuery = searchParams.get("q") ?? initialQuery ?? ""
  const urlCategory = searchParams.get("category") ?? initialCategory ?? ""
  const urlSort = searchParams.get("sort") ?? initialSort ?? "default"

  const [searchQuery, setSearchQuery] = useState<string>(urlQuery)
  const [selectedCategory, setSelectedCategory] = useState<string>(urlCategory)
  const [sortBy, setSortBy] = useState<string>(urlSort)

  // Derive categories strictly from the currently uploaded active products
  const categories = useMemo<DerivedCategory[]>(() => {
    const counts = new Map<string, number>()
    for (const p of initialProducts) {
      const cat = (p.category || "").trim()
      if (!cat) continue
      counts.set(cat, (counts.get(cat) || 0) + 1)
    }
    return Array.from(counts.entries()).map(([name, count]) => ({
      name,
      slug: slugifyCategory(name),
      count,
    }))
  }, [initialProducts])

  // Resolve URL category (could be slug or exact category name) to exact category name
  const resolvedCategoryName = useMemo(() => {
    const raw = selectedCategory.trim().toLowerCase()
    if (!raw || raw === "all") return "all"
    const match = categories.find(
      (c) => c.name.toLowerCase() === raw || c.slug === raw
    )
    return match ? match.name : "all"
  }, [selectedCategory, categories])

  // Sync state if URL search parameters change (e.g. Back/Forward navigation)
  useEffect(() => {
    setSearchQuery(searchParams.get("q") ?? "")
    setSelectedCategory(searchParams.get("category") ?? "")
    setSortBy(searchParams.get("sort") ?? "default")
  }, [searchParams])

  const updateUrlFilters = (next: { q: string; category: string; sort: string }) => {
    const params = new URLSearchParams(searchParams.toString())
    if (next.q.trim()) {
      params.set("q", next.q)
    } else {
      params.delete("q")
    }
    if (next.category && next.category !== "all") {
      params.set("category", next.category)
    } else {
      params.delete("category")
    }
    if (next.sort && next.sort !== "default") {
      params.set("sort", next.sort)
    } else {
      params.delete("sort")
    }
    const qs = params.toString()
    router.replace(qs ? `/products?${qs}` : "/products", { scroll: false })
  }

  const handleCategorySelect = (catSlugOrAll: string) => {
    setSelectedCategory(catSlugOrAll)
    updateUrlFilters({ q: searchQuery, category: catSlugOrAll, sort: sortBy })
  }

  const handleSearchChange = (nextQ: string) => {
    setSearchQuery(nextQ)
    updateUrlFilters({ q: nextQ, category: selectedCategory, sort: sortBy })
  }

  const handleSortChange = (nextSort: string) => {
    setSortBy(nextSort)
    updateUrlFilters({ q: searchQuery, category: selectedCategory, sort: nextSort })
  }

  // Filter & sort products
  const filteredProducts = useMemo(() => {
    return initialProducts
      .filter((p) => {
        if (resolvedCategoryName !== "all") {
          const prodCat = (p.category || "").trim().toLowerCase()
          if (prodCat !== resolvedCategoryName.toLowerCase()) {
            return false
          }
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim()
          const nameMatch = p.name ? p.name.toLowerCase().includes(q) : false
          const descMatch = p.description ? p.description.toLowerCase().includes(q) : false
          const shortDescMatch = p.shortDescription ? p.shortDescription.toLowerCase().includes(q) : false
          const skuMatch = p.sku ? p.sku.toLowerCase().includes(q) : false
          const catMatch = p.category ? p.category.toLowerCase().includes(q) : false

          if (!nameMatch && !descMatch && !shortDescMatch && !skuMatch && !catMatch) {
            return false
          }
        }

        return true
      })
      .sort((a, b) => {
        const priceA = a.discountPrice ? Number(a.discountPrice) : Number(a.price) || 0
        const priceB = b.discountPrice ? Number(b.discountPrice) : Number(b.price) || 0

        if (sortBy === "price-low") return priceA - priceB
        if (sortBy === "price-high") return priceB - priceA
        if (sortBy === "name-asc") return (a.name || "").localeCompare(b.name || "")
        if (sortBy === "name-desc") return (b.name || "").localeCompare(a.name || "")
        return 0
      })
  }, [initialProducts, resolvedCategoryName, searchQuery, sortBy])

  const handleResetFilters = () => {
    setSearchQuery("")
    setSelectedCategory("")
    setSortBy("default")
    router.replace("/products", { scroll: false })
  }

  const hasActiveFilter = resolvedCategoryName !== "all" || searchQuery.trim().length > 0 || sortBy !== "default"

  return (
    <div style={{ width: "100%", maxWidth: 1360, margin: "0 auto", padding: "0 24px" }}>
      {/* ── Category Filter Pills ── */}
      {categories.length > 0 && (
        <div
          role="tablist"
          aria-label="Product Categories"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 10,
            marginBottom: 20,
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={resolvedCategoryName === "all"}
            onClick={() => handleCategorySelect("all")}
            style={{
              padding: "9px 18px",
              borderRadius: 9999,
              fontSize: 13.5,
              fontWeight: 700,
              border: resolvedCategoryName === "all" ? "1.5px solid #d40027" : "1px solid #eadfe0",
              background: resolvedCategoryName === "all" ? "#d40027" : "#FFFFFF",
              color: resolvedCategoryName === "all" ? "#FFFFFF" : "#211c1d",
              cursor: "pointer",
              transition: "all 0.18s ease",
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              boxShadow: resolvedCategoryName === "all" ? "0 4px 12px rgba(212, 0, 39, 0.22)" : "0 1px 2px rgba(0,0,0,0.03)",
            }}
          >
            <span>All Products</span>
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 800,
                padding: "2px 7px",
                borderRadius: 9999,
                background: resolvedCategoryName === "all" ? "rgba(255,255,255,0.22)" : "#F3F4F6",
                color: resolvedCategoryName === "all" ? "#FFFFFF" : "#4B5563",
              }}
            >
              {initialProducts.length}
            </span>
          </button>

          {categories.map((cat) => {
            const active = resolvedCategoryName === cat.name
            return (
              <button
                key={cat.slug}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleCategorySelect(cat.slug)}
                style={{
                  padding: "9px 18px",
                  borderRadius: 9999,
                  fontSize: 13.5,
                  fontWeight: 700,
                  border: active ? "1.5px solid #d40027" : "1px solid #eadfe0",
                  background: active ? "#d40027" : "#FFFFFF",
                  color: active ? "#FFFFFF" : "#211c1d",
                  cursor: "pointer",
                  transition: "all 0.18s ease",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  boxShadow: active ? "0 4px 12px rgba(212, 0, 39, 0.22)" : "0 1px 2px rgba(0,0,0,0.03)",
                }}
              >
                <span>{cat.name}</span>
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 800,
                    padding: "2px 7px",
                    borderRadius: 9999,
                    background: active ? "rgba(255,255,255,0.22)" : "#F3F4F6",
                    color: active ? "#FFFFFF" : "#4B5563",
                  }}
                >
                  {cat.count}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {/* ── Search & Sort Toolbar ── */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          marginBottom: 28,
          padding: "14px 18px",
          background: "#FFFFFF",
          borderRadius: 12,
          border: "1px solid #E5E7EB",
          boxShadow: "0 1px 3px rgba(0, 0, 0, 0.04)",
        }}
      >
        {/* Search input */}
        <div style={{ position: "relative", flex: "1 1 260px", maxWidth: 420 }}>
          <input
            type="text"
            placeholder="Search by product name, category, SKU..."
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            style={{
              width: "100%",
              padding: "10px 36px 10px 38px",
              borderRadius: 8,
              border: "1px solid #E5E7EB",
              background: "#F9FAFB",
              fontSize: 14,
              color: "#17191C",
              outline: "none",
              transition: "border-color 0.2s, box-shadow 0.2s",
            }}
            onFocus={(e) => {
              e.target.style.borderColor = "#d40027"
              e.target.style.boxShadow = "0 0 0 3px rgba(212, 0, 39, 0.12)"
              e.target.style.background = "#FFFFFF"
            }}
            onBlur={(e) => {
              e.target.style.borderColor = "#E5E7EB"
              e.target.style.boxShadow = "none"
              e.target.style.background = "#F9FAFB"
            }}
          />
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#9CA3AF"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ position: "absolute", left: 13, top: 13, pointerEvents: "none" }}
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          {searchQuery && (
            <button
              onClick={() => handleSearchChange("")}
              type="button"
              aria-label="Clear search"
              style={{
                position: "absolute",
                right: 10,
                top: 9,
                background: "transparent",
                border: "none",
                color: "#9CA3AF",
                cursor: "pointer",
                fontSize: 15,
                padding: "2px 4px",
              }}
            >
              ✕
            </button>
          )}
        </div>

        {/* Results summary, Reset & Sort dropdown */}
        <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          <span style={{ fontSize: 13.5, color: "#6B7280", fontWeight: 500 }}>
            Showing <strong style={{ color: "#17191C" }}>{filteredProducts.length}</strong>{" "}
            {filteredProducts.length === 1 ? "product" : "products"}
          </span>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              style={{
                fontSize: 12.5,
                fontWeight: 700,
                color: "#d40027",
                background: "#fff4f5",
                border: "1px solid #eadfe0",
                borderRadius: 6,
                padding: "6px 12px",
                cursor: "pointer",
              }}
            >
              Reset
            </button>
          )}

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <label htmlFor="sort-select" style={{ fontSize: 13.5, color: "#4B5563", fontWeight: 600 }}>
              Sort:
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => handleSortChange(e.target.value)}
              style={{
                padding: "8px 12px",
                borderRadius: 8,
                border: "1px solid #E5E7EB",
                background: "#FFFFFF",
                fontSize: 13.5,
                color: "#17191C",
                fontWeight: 500,
                cursor: "pointer",
                outline: "none",
              }}
            >
              <option value="default">Featured</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
              <option value="name-asc">Name: A to Z</option>
              <option value="name-desc">Name: Z to A</option>
            </select>
          </div>
        </div>
      </div>

      {/* ── Products Grid ── */}
      {filteredProducts.length > 0 ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(min(270px, 100%), 1fr))",
            gap: 24,
            marginBottom: 48,
          }}
        >
          {filteredProducts.map((product, idx) => (
            <ProductCard key={product.id || product.handle || idx} product={product} index={idx} />
          ))}
        </div>
      ) : (
        /* Empty State */
        <div
          style={{
            background: "#FFFFFF",
            borderRadius: 16,
            border: "1px solid #E5E7EB",
            padding: "56px 24px",
            textAlign: "center",
            maxWidth: 560,
            margin: "0 auto 56px",
            boxShadow: "0 2px 8px rgba(0, 0, 0, 0.04)",
          }}
        >
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: "50%",
              background: "#fff4f5",
              color: "#d40027",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 18px",
            }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </div>

          <h3 style={{ fontSize: 20, fontWeight: 800, color: "#17191C", marginBottom: 8 }}>
            {initialProducts.length === 0 ? "New Products Arriving Soon" : "No Products Found"}
          </h3>

          <p style={{ fontSize: 14.5, color: "#6B7280", lineHeight: 1.6, marginBottom: 24 }}>
            {initialProducts.length === 0
              ? "Our product catalog is currently being updated. New smart home arrivals will appear automatically here once uploaded."
              : `We couldn't find any products matching your current filters${searchQuery ? ` for "${searchQuery}"` : ""}.`}
          </p>

          <button
            onClick={handleResetFilters}
            type="button"
            style={{
              background: "#d40027",
              color: "#FFFFFF",
              border: "none",
              borderRadius: 8,
              padding: "11px 24px",
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            View All Products
          </button>
        </div>
      )}
    </div>
  )
}
