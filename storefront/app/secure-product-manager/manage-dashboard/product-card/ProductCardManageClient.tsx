"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import PaginationControls from "@/components/PaginationControls"
import { formatPrice } from "@/lib/format"
import { paginateItems } from "@/lib/pagination"
import type { HomepageProductCardData, SelectableProductOption } from "@/lib/db/manage-sections"

const PAGE_SIZE = 5
const MAX_SELECTED = 6

function getLowestAvailablePosition(map: Record<string, number>): number | null {
  const used = new Set(Object.values(map))
  for (let pos = 1; pos <= MAX_SELECTED; pos++) {
    if (!used.has(pos)) return pos
  }
  return null
}

function buildInitialSelectionMap(cards: HomepageProductCardData[]): Record<string, number> {
  const map: Record<string, number> = {}
  const activeSorted = [...cards]
    .filter((c) => c.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .slice(0, MAX_SELECTED)

  for (const c of activeSorted) {
    const used = new Set(Object.values(map))
    const candidate = c.displayOrder
    if (
      Number.isInteger(candidate) &&
      candidate >= 1 &&
      candidate <= MAX_SELECTED &&
      !used.has(candidate)
    ) {
      map[c.productId] = candidate
    } else {
      const next = getLowestAvailablePosition(map)
      if (next !== null) map[c.productId] = next
    }
  }
  return map
}

function serializeSelection(map: Record<string, number>): string {
  return JSON.stringify(
    Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id, order]) => [id, order])
  )
}

export default function ProductCardManageClient({
  initialCards,
  products,
}: {
  initialCards: HomepageProductCardData[]
  products: SelectableProductOption[]
}) {
  const [savedMap, setSavedMap] = useState<Record<string, number>>(() =>
    buildInitialSelectionMap(initialCards)
  )
  const [selectedMap, setSelectedMap] = useState<Record<string, number>>(() =>
    buildInitialSelectionMap(initialCards)
  )
  const [searchTerm, setSearchTerm] = useState("")
  const [page, setPage] = useState(1)
  const [saving, setSaving] = useState(false)
  const [successMsg, setSuccessMsg] = useState("")
  const [errorMsg, setErrorMsg] = useState("")

  const selectedCount = Object.keys(selectedMap).length
  const limitReached = selectedCount >= MAX_SELECTED
  const isDirty = serializeSelection(selectedMap) !== serializeSelection(savedMap)

  useEffect(() => {
    if (!isDirty) return
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [isDirty])

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) =>
        p.productName.toLowerCase().includes(q) ||
        p.productId.toLowerCase().includes(q)
    )
  }, [products, searchTerm])

  const { items: pagedProducts, pagination } = useMemo(
    () => paginateItems(filteredProducts, page, PAGE_SIZE),
    [filteredProducts, page]
  )

  const toggleProduct = (productId: string) => {
    setSuccessMsg("")
    setErrorMsg("")

    setSelectedMap((prev) => {
      if (productId in prev) {
        const next = { ...prev }
        delete next[productId]
        return next
      }
      if (Object.keys(prev).length >= MAX_SELECTED) {
        setErrorMsg("You can select a maximum of 6 products for the homepage.")
        return prev
      }
      const nextPos = getLowestAvailablePosition(prev)
      if (nextPos === null) {
        setErrorMsg("You can select a maximum of 6 products for the homepage.")
        return prev
      }
      return { ...prev, [productId]: nextPos }
    })
  }

  const updateOrder = (productId: string, value: number) => {
    setSuccessMsg("")
    setErrorMsg("")
    setSelectedMap((prev) => {
      if (!(productId in prev)) return prev
      const clamped = Math.max(1, Math.min(MAX_SELECTED, Math.floor(value) || 1))
      return { ...prev, [productId]: clamped }
    })
  }

  const handleSave = async () => {
    setErrorMsg("")
    setSuccessMsg("")

    const entries = Object.entries(selectedMap)
      .sort((a, b) => a[1] - b[1])
      .map(([productId, displayOrder]) => ({ productId, displayOrder }))

    if (entries.length > MAX_SELECTED) {
      setErrorMsg("You can select a maximum of 6 products for the homepage.")
      return
    }
    const positions = entries.map((e) => e.displayOrder)
    if (positions.some((p) => p < 1 || p > MAX_SELECTED) || new Set(positions).size !== positions.length) {
      setErrorMsg("Each selected product must have a unique display position between 1 and 6.")
      return
    }

    setSaving(true)
    try {
      const res = await fetch("/api/product-manager/manage-dashboard/product-card", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: entries }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data?.error || "Failed to save product card selection")
      }
      const nextMap = buildInitialSelectionMap(data.cards || [])
      setSavedMap(nextMap)
      setSelectedMap(nextMap)
      setSuccessMsg(
        `Saved ${entries.length} homepage product ${entries.length === 1 ? "card" : "cards"}.`
      )
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save product card selection")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ width: "100%", maxWidth: 1200, padding: "24px 18px 56px", boxSizing: "border-box" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 14, marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, color: "#d40027", letterSpacing: "0.08em" }}>
            MANAGE DASHBOARD
          </div>
          <h1 style={{ fontSize: 24, fontWeight: 900, margin: "4px 0 4px" }}>
            Product Card Selection
          </h1>
          <p style={{ fontSize: 13.5, color: "#6b7280", margin: 0 }}>
            Select up to 6 catalog products to display on the homepage Product Card section.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <Link
            href="/secure-product-manager/manage-dashboard"
            className="pm-btn pm-btn-secondary"
            style={{ textDecoration: "none" }}
          >
            ← Back to Manage Dashboard
          </Link>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !isDirty}
            className="pm-btn pm-btn-primary"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>

      {/* Status + Search Bar */}
      <div
        className="pm-card"
        style={{
          padding: "14px 18px",
          marginBottom: 16,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
          <span
            style={{
              padding: "6px 12px",
              borderRadius: 999,
              fontSize: 13,
              fontWeight: 800,
              background: limitReached ? "#fff4f5" : "#ecfdf5",
              color: limitReached ? "#d40027" : "#065f46",
              border: limitReached ? "1px solid #f5c2c7" : "1px solid #a7f3d0",
            }}
          >
            Selected Products: {selectedCount}/{MAX_SELECTED}
          </span>
          {limitReached && (
            <span style={{ fontSize: 13, fontWeight: 700, color: "#b91c1c" }}>
              You can select a maximum of 6 products for the homepage.
            </span>
          )}
        </div>

        <div style={{ flex: "1 1 260px", maxWidth: 360, minWidth: 0 }}>
          <input
            type="text"
            className="pm-input"
            placeholder="Search by product name or ID..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value)
              setPage(1)
            }}
          />
        </div>
      </div>

      {isDirty && (
        <div style={{ padding: 12, borderRadius: 8, background: "#fffbeb", border: "1px solid #fde68a", color: "#92400e", marginBottom: 14, fontWeight: 600, fontSize: 13.5 }}>
          You have unsaved selection changes. Click <strong>Save Changes</strong> to update the homepage.
        </div>
      )}
      {successMsg && (
        <div style={{ padding: 12, borderRadius: 8, background: "#ecfdf5", border: "1px solid #a7f3d0", color: "#065f46", marginBottom: 14, fontWeight: 600, fontSize: 13.5 }}>
          {successMsg}
        </div>
      )}
      {errorMsg && (
        <div style={{ padding: 12, borderRadius: 8, background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", marginBottom: 14, fontWeight: 600, fontSize: 13.5 }}>
          {errorMsg}
        </div>
      )}

      <div className="pm-card" style={{ padding: 0, overflow: "hidden" }}>
        {filteredProducts.length === 0 ? (
          <div style={{ padding: 48, textAlign: "center", color: "#6b7280" }}>
            {products.length === 0
              ? "No products available in the database."
              : "No products match your search."}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="pm-desktop-table pm-table-wrap">
              <table className="pm-table">
                <thead>
                  <tr>
                    <th style={{ width: 52 }}>Select</th>
                    <th style={{ width: 64 }}>Image</th>
                    <th>Product Name &amp; ID</th>
                    <th>Price</th>
                    <th>Display Order</th>
                    <th>Selection Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedProducts.map((p) => {
                    const isSelected = p.productId in selectedMap
                    const disabled = !isSelected && limitReached
                    return (
                      <tr
                        key={p.productId}
                        style={{ background: isSelected ? "#fff4f5" : undefined }}
                      >
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Select ${p.productName}`}
                            checked={isSelected}
                            disabled={disabled}
                            onChange={() => toggleProduct(p.productId)}
                            style={{ width: 18, height: 18, cursor: disabled ? "not-allowed" : "pointer", accentColor: "#d40027" }}
                          />
                        </td>
                        <td>
                          {p.primaryImage ? (
                            <img
                              src={p.primaryImage}
                              alt={p.productName}
                              style={{ width: 44, height: 44, borderRadius: 8, objectFit: "cover", border: "1px solid #e5e7eb" }}
                            />
                          ) : (
                            <div style={{ width: 44, height: 44, borderRadius: 8, background: "#f3f4f6" }} />
                          )}
                        </td>
                        <td>
                          <div style={{ fontWeight: 700, color: "#111827" }}>{p.productName}</div>
                          <div style={{ fontSize: 12, color: "#6b7280", fontFamily: "monospace" }}>
                            ID: {p.productId}
                          </div>
                        </td>
                        <td style={{ fontWeight: 700 }}>
                          {formatPrice(p.discountPrice ?? p.price)}
                        </td>
                        <td>
                          {isSelected ? (
                            <input
                              type="number"
                              min={1}
                              max={6}
                              aria-label={`Display order for ${p.productName}`}
                              value={selectedMap[p.productId]}
                              onChange={(e) => updateOrder(p.productId, Number(e.target.value))}
                              className="pm-input"
                              style={{ width: 84, height: 34, padding: "4px 8px" }}
                            />
                          ) : (
                            <span style={{ color: "#9ca3af" }}>—</span>
                          )}
                        </td>
                        <td>
                          <span
                            style={{
                              padding: "3px 10px",
                              borderRadius: 999,
                              fontSize: 12,
                              fontWeight: 700,
                              background: isSelected ? "#ecfdf5" : "#f3f4f6",
                              color: isSelected ? "#065f46" : "#4b5563",
                            }}
                          >
                            {isSelected ? `Position ${selectedMap[p.productId]}` : "Not Selected"}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="pm-mobile-cards" style={{ padding: 14 }}>
              {pagedProducts.map((p) => {
                const isSelected = p.productId in selectedMap
                const disabled = !isSelected && limitReached
                return (
                  <div
                    key={p.productId}
                    className="pm-mobile-card"
                    style={{ background: isSelected ? "#fff4f5" : "#ffffff" }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${p.productName}`}
                        checked={isSelected}
                        disabled={disabled}
                        onChange={() => toggleProduct(p.productId)}
                        style={{ width: 20, height: 20, flexShrink: 0, accentColor: "#d40027" }}
                      />
                      {p.primaryImage && (
                        <img
                          src={p.primaryImage}
                          alt={p.productName}
                          style={{ width: 46, height: 46, borderRadius: 8, objectFit: "cover", flexShrink: 0 }}
                        />
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 800, fontSize: 14 }}>{p.productName}</div>
                        <div style={{ fontSize: 12, color: "#6b7280", fontFamily: "monospace" }}>
                          {p.productId}
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>
                          {formatPrice(p.discountPrice ?? p.price)}
                        </div>
                      </div>
                    </div>

                    {isSelected && (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 10, paddingTop: 8, borderTop: "1px solid #f3f4f6" }}>
                        <span style={{ fontSize: 12.5, fontWeight: 700, color: "#065f46" }}>
                          Selected (Pos {selectedMap[p.productId]})
                        </span>
                        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 700 }}>
                          Position (1–6):
                          <input
                            type="number"
                            min={1}
                            max={6}
                            value={selectedMap[p.productId]}
                            onChange={(e) => updateOrder(p.productId, Number(e.target.value))}
                            className="pm-input"
                            style={{ width: 72, height: 32, padding: "4px 8px" }}
                          />
                        </label>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            <PaginationControls
              pagination={pagination}
              onPageChange={setPage}
              itemLabel="products"
            />
          </>
        )}
      </div>
    </div>
  )
}
