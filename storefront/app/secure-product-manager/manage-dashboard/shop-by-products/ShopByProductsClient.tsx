"use client"

import { useMemo, useRef, useState } from "react"
import Link from "next/link"
import PaginationControls from "@/components/PaginationControls"
import { paginateItems } from "@/lib/pagination"
import type { ShopByProductData } from "@/lib/db/manage-sections"

const PAGE_SIZE = 5
const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"]
const MAX_IMAGE_BYTES = 10 * 1024 * 1024

function makeBlank(): ShopByProductData {
  return {
    id: "",
    label: "",
    imageUrl: "",
    imagePublicId: "",
    href: "/products",
    displayOrder: 0,
    isActive: true,
  }
}

export default function ShopByProductsClient({ initialItems }: { initialItems: ShopByProductData[] }) {
  const [items, setItems] = useState<ShopByProductData[]>(initialItems)
  const [viewMode, setViewMode] = useState<"list" | "create" | "edit">("list")
  const [draft, setDraft] = useState<ShopByProductData>(makeBlank())
  const [page, setPage] = useState(1)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<ShopByProductData | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState("")
  const [errorMsg, setErrorMsg] = useState("")
  const fileRef = useRef<HTMLInputElement>(null)

  const { items: pagedItems, pagination } = useMemo(
    () => paginateItems(items, page, PAGE_SIZE),
    [items, page]
  )

  const openCreate = () => {
    setDraft({ ...makeBlank(), displayOrder: items.length })
    setSuccessMsg("")
    setErrorMsg("")
    setViewMode("create")
  }

  const openEdit = (item: ShopByProductData) => {
    setDraft(item)
    setSuccessMsg("")
    setErrorMsg("")
    setViewMode("edit")
  }

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    setErrorMsg("")
    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      setErrorMsg("Unsupported image format. Please upload JPG, PNG, or WebP.")
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErrorMsg("Image exceeds 10MB limit.")
      return
    }
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("productId", "shop_by_products")
      formData.append("resourceType", "image")
      const res = await fetch("/api/product-manager/upload", { method: "POST", body: formData })
      const data = await res.json()
      if (!res.ok || !data?.media?.url) throw new Error(data?.error || "Upload failed")
      setDraft((prev) => ({
        ...prev,
        imageUrl: data.media.url,
        imagePublicId: data.media.publicId || "",
      }))
      setSuccessMsg("Image uploaded to Cloudinary.")
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Upload failed")
    } finally {
      setUploading(false)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg("")
    setSuccessMsg("")
    setSaving(true)
    try {
      const isCreate = viewMode === "create"
      const res = await fetch("/api/product-manager/manage-dashboard/shop-by-products", {
        method: isCreate ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isCreate ? {} : { id: draft.id }),
          label: draft.label,
          imageUrl: draft.imageUrl,
          imagePublicId: draft.imagePublicId,
          href: draft.href,
          displayOrder: Number(draft.displayOrder) || 0,
          isActive: draft.isActive,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data?.item) throw new Error(data?.error || "Failed to save entry")
      const saved: ShopByProductData = data.item
      setItems((prev) => {
        const next = isCreate ? [...prev, saved] : prev.map((x) => (x.id === saved.id ? saved : x))
        return [...next].sort((a, b) => a.displayOrder - b.displayOrder)
      })
      setViewMode("list")
      setSuccessMsg(`"${saved.label}" saved successfully.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save entry")
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (item: ShopByProductData) => {
    if (togglingId) return
    setTogglingId(item.id)
    setErrorMsg("")
    try {
      const res = await fetch("/api/product-manager/manage-dashboard/shop-by-products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, isActive: !item.isActive }),
      })
      const data = await res.json()
      if (!res.ok || !data?.item) throw new Error(data?.error || "Failed to update status")
      setItems((prev) => prev.map((x) => (x.id === data.item.id ? data.item : x)))
      setSuccessMsg(`"${data.item.label}" is now ${data.item.isActive ? "Active" : "Inactive"}.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update status")
    } finally {
      setTogglingId(null)
    }
  }

  const handleDelete = async () => {
    if (!confirmDelete || deletingId) return
    setDeletingId(confirmDelete.id)
    setErrorMsg("")
    try {
      const res = await fetch(
        `/api/product-manager/manage-dashboard/shop-by-products?id=${encodeURIComponent(confirmDelete.id)}`,
        { method: "DELETE" }
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || "Failed to delete entry")
      setItems((prev) => prev.filter((x) => x.id !== confirmDelete.id))
      setSuccessMsg(`"${confirmDelete.label}" deleted.`)
      setConfirmDelete(null)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete entry")
      setConfirmDelete(null)
    } finally {
      setDeletingId(null)
    }
  }

  if (viewMode !== "list") {
    return (
      <div style={{ width: "100%", maxWidth: 820, padding: "24px 18px 56px", boxSizing: "border-box" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, color: "#d40027", letterSpacing: "0.08em" }}>SHOP BY PRODUCTS</div>
            <h1 style={{ fontSize: 22, fontWeight: 900, margin: "4px 0 0" }}>
              {viewMode === "create" ? "Add Shop by Product Entry" : `Edit: ${draft.label}`}
            </h1>
          </div>
          <button type="button" onClick={() => setViewMode("list")} className="pm-btn pm-btn-secondary">
            ← Back to Entries
          </button>
        </div>

        {successMsg && <div style={{ padding: 12, borderRadius: 8, background: "#ecfdf5", color: "#065f46", marginBottom: 14, fontWeight: 600 }}>{successMsg}</div>}
        {errorMsg && <div style={{ padding: 12, borderRadius: 8, background: "#fef2f2", color: "#b91c1c", marginBottom: 14, fontWeight: 600 }}>{errorMsg}</div>}

        <form onSubmit={handleSave} className="pm-card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <div style={{ width: 88, height: 88, borderRadius: "50%", overflow: "hidden", border: "1px solid #e5e7eb", background: "#f9fafb", flexShrink: 0 }}>
              {draft.imageUrl ? (
                <img src={draft.imageUrl} alt={draft.label} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : null}
            </div>
            <div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleUpload} style={{ display: "none" }} />
              <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="pm-btn pm-btn-secondary">
                {uploading ? "Uploading..." : "Upload Image (Cloudinary)"}
              </button>
            </div>
          </div>

          <div>
            <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Display Name</label>
            <input className="pm-input" value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} required maxLength={60} />
          </div>

          <div>
            <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Destination URL</label>
            <input className="pm-input" value={draft.href} onChange={(e) => setDraft({ ...draft, href: e.target.value })} required placeholder="/products/..." />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14 }}>
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Display Order</label>
              <input type="number" min={0} className="pm-input" value={draft.displayOrder} onChange={(e) => setDraft({ ...draft, displayOrder: Number(e.target.value) || 0 })} />
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, fontSize: 13.5, paddingTop: 22 }}>
              <input type="checkbox" checked={draft.isActive} onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })} />
              Active on Homepage
            </label>
          </div>

          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <button type="button" onClick={() => setViewMode("list")} className="pm-btn pm-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving || uploading} className="pm-btn pm-btn-primary">
              {saving ? "Saving..." : "Save Entry"}
            </button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div style={{ width: "100%", maxWidth: 1200, padding: "24px 18px 56px", boxSizing: "border-box" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 14, marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, color: "#d40027", letterSpacing: "0.08em" }}>MANAGE DASHBOARD</div>
          <h1 style={{ fontSize: 24, fontWeight: 900, margin: "4px 0 4px" }}>Shop by Products</h1>
          <p style={{ fontSize: 13.5, color: "#6b7280", margin: 0 }}>Manage circular category shortcuts on the homepage.</p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <Link href="/secure-product-manager/manage-dashboard" className="pm-btn pm-btn-secondary" style={{ textDecoration: "none" }}>
            ← Back to Manage Dashboard
          </Link>
          <button type="button" onClick={openCreate} className="pm-btn pm-btn-primary">+ Add Entry</button>
        </div>
      </div>

      {successMsg && <div style={{ padding: 12, borderRadius: 8, background: "#ecfdf5", color: "#065f46", marginBottom: 14, fontWeight: 600 }}>{successMsg}</div>}
      {errorMsg && <div style={{ padding: 12, borderRadius: 8, background: "#fef2f2", color: "#b91c1c", marginBottom: 14, fontWeight: 600 }}>{errorMsg}</div>}

      <div className="pm-card" style={{ padding: 0, overflow: "hidden" }}>
        {items.length === 0 ? (
          <div style={{ padding: 48, textAlign: "center", color: "#6b7280" }}>No Shop by Products entries found.</div>
        ) : (
          <>
            <div className="pm-desktop-table pm-table-wrap">
              <table className="pm-table">
                <thead>
                  <tr>
                    <th>Image</th>
                    <th>Display Name</th>
                    <th>Destination URL</th>
                    <th>Order</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedItems.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <img src={item.imageUrl} alt={item.label} style={{ width: 46, height: 46, borderRadius: "50%", objectFit: "cover", border: "1px solid #e5e7eb" }} />
                      </td>
                      <td style={{ fontWeight: 700 }}>{item.label}</td>
                      <td style={{ fontFamily: "monospace", fontSize: 12.5, color: "#4b5563" }}>{item.href}</td>
                      <td>{item.displayOrder}</td>
                      <td>
                        <span style={{ padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700, background: item.isActive ? "#ecfdf5" : "#f3f4f6", color: item.isActive ? "#065f46" : "#4b5563" }}>
                          {item.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
                          <button type="button" onClick={() => openEdit(item)} className="pm-btn pm-btn-secondary" style={{ padding: "6px 10px", fontSize: 12.5 }}>Edit</button>
                          <button type="button" onClick={() => handleToggle(item)} disabled={togglingId === item.id} className="pm-btn pm-btn-secondary" style={{ padding: "6px 10px", fontSize: 12.5 }}>
                            {item.isActive ? "Deactivate" : "Activate"}
                          </button>
                          <button type="button" onClick={() => setConfirmDelete(item)} className="pm-btn pm-btn-secondary" style={{ padding: "6px 10px", fontSize: 12.5, color: "#b91c1c" }}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pm-mobile-cards" style={{ padding: 14 }}>
              {pagedItems.map((item) => (
                <div key={item.id} className="pm-mobile-card">
                  <div className="pm-mobile-card-head">
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <img src={item.imageUrl} alt={item.label} style={{ width: 42, height: 42, borderRadius: "50%", objectFit: "cover" }} />
                      <div>
                        <div style={{ fontWeight: 800 }}>{item.label}</div>
                        <div style={{ fontSize: 12, color: "#6b7280" }}>Order: {item.displayOrder}</div>
                      </div>
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 700, color: item.isActive ? "#065f46" : "#4b5563" }}>
                      {item.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, fontFamily: "monospace", color: "#4b5563", marginBottom: 10, wordBreak: "break-all" }}>{item.href}</div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button type="button" onClick={() => openEdit(item)} className="pm-btn pm-btn-secondary" style={{ padding: "6px 10px", fontSize: 12.5 }}>Edit</button>
                    <button type="button" onClick={() => handleToggle(item)} disabled={togglingId === item.id} className="pm-btn pm-btn-secondary" style={{ padding: "6px 10px", fontSize: 12.5 }}>
                      {item.isActive ? "Deactivate" : "Activate"}
                    </button>
                    <button type="button" onClick={() => setConfirmDelete(item)} className="pm-btn pm-btn-secondary" style={{ padding: "6px 10px", fontSize: 12.5, color: "#b91c1c" }}>Delete</button>
                  </div>
                </div>
              ))}
            </div>

            <PaginationControls pagination={pagination} onPageChange={setPage} itemLabel="entries" />
          </>
        )}
      </div>

      {confirmDelete && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(17,24,39,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 80 }}>
          <div style={{ background: "#ffffff", borderRadius: 14, padding: 22, maxWidth: 400, width: "100%" }}>
            <h2 style={{ fontSize: 16, fontWeight: 800, margin: "0 0 8px" }}>Delete Entry?</h2>
            <p style={{ fontSize: 13.5, color: "#6b7280", margin: "0 0 16px" }}>
              Delete <strong>{confirmDelete.label}</strong>?
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button type="button" onClick={() => setConfirmDelete(null)} disabled={Boolean(deletingId)} className="pm-btn pm-btn-secondary">Cancel</button>
              <button type="button" onClick={handleDelete} disabled={Boolean(deletingId)} className="pm-btn pm-btn-primary">
                {deletingId ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
