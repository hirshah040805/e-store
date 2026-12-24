"use client"

import { useMemo, useRef, useState } from "react"
import Link from "next/link"
import PaginationControls from "@/components/PaginationControls"
import { paginateItems } from "@/lib/pagination"
import type { ClaspoInActionData } from "@/lib/db/manage-sections"

const PAGE_SIZE = 5

function makeBlank(): ClaspoInActionData {
  return {
    id: "",
    title: "",
    caption: "",
    mediaType: "image",
    mediaUrl: "",
    mediaPublicId: "",
    posterUrl: "",
    productHref: "/products",
    displayOrder: 0,
    isActive: true,
  }
}

export default function ClaspoInActionClient({ initialItems }: { initialItems: ClaspoInActionData[] }) {
  const [items, setItems] = useState<ClaspoInActionData[]>(initialItems)
  const [viewMode, setViewMode] = useState<"list" | "create" | "edit">("list")
  const [draft, setDraft] = useState<ClaspoInActionData>(makeBlank())
  const [page, setPage] = useState(1)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<ClaspoInActionData | null>(null)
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

  const openEdit = (item: ClaspoInActionData) => {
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
    const isVideo = file.type.startsWith("video/")
    const resourceType = isVideo ? "video" : "image"
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("productId", "claspo_in_action")
      formData.append("resourceType", resourceType)
      const res = await fetch("/api/product-manager/upload", { method: "POST", body: formData })
      const data = await res.json()
      if (!res.ok || !data?.media?.url) throw new Error(data?.error || "Upload failed")
      setDraft((prev) => ({
        ...prev,
        mediaType: resourceType,
        mediaUrl: data.media.url,
        mediaPublicId: data.media.publicId || "",
      }))
      setSuccessMsg(`${isVideo ? "Video" : "Image"} uploaded to Cloudinary.`)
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
      const res = await fetch("/api/product-manager/manage-dashboard/claspo-in-action", {
        method: isCreate ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isCreate ? {} : { id: draft.id }),
          title: draft.title,
          caption: draft.caption,
          mediaType: draft.mediaType,
          mediaUrl: draft.mediaUrl,
          mediaPublicId: draft.mediaPublicId,
          posterUrl: draft.posterUrl,
          productHref: draft.productHref || "/products",
          displayOrder: Number(draft.displayOrder) || 0,
          isActive: draft.isActive,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data?.item) throw new Error(data?.error || "Failed to save media item")
      const saved: ClaspoInActionData = data.item
      setItems((prev) => {
        const next = isCreate ? [...prev, saved] : prev.map((x) => (x.id === saved.id ? saved : x))
        return [...next].sort((a, b) => a.displayOrder - b.displayOrder)
      })
      setViewMode("list")
      setSuccessMsg(`"${saved.title}" saved successfully.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save media item")
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (item: ClaspoInActionData) => {
    if (togglingId) return
    setTogglingId(item.id)
    setErrorMsg("")
    try {
      const res = await fetch("/api/product-manager/manage-dashboard/claspo-in-action", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, isActive: !item.isActive }),
      })
      const data = await res.json()
      if (!res.ok || !data?.item) throw new Error(data?.error || "Failed to update status")
      setItems((prev) => prev.map((x) => (x.id === data.item.id ? data.item : x)))
      setSuccessMsg(`"${data.item.title}" is now ${data.item.isActive ? "Active" : "Inactive"}.`)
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
        `/api/product-manager/manage-dashboard/claspo-in-action?id=${encodeURIComponent(confirmDelete.id)}`,
        { method: "DELETE" }
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || "Failed to delete media")
      setItems((prev) => prev.filter((x) => x.id !== confirmDelete.id))
      setSuccessMsg(`"${confirmDelete.title}" deleted.`)
      setConfirmDelete(null)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete media")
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
            <div style={{ fontSize: 11, fontWeight: 800, color: "#d40027", letterSpacing: "0.08em" }}>CLASPO IN ACTION</div>
            <h1 style={{ fontSize: 22, fontWeight: 900, margin: "4px 0 0" }}>
              {viewMode === "create" ? "Add Showcase Media" : `Edit: ${draft.title}`}
            </h1>
          </div>
          <button type="button" onClick={() => setViewMode("list")} className="pm-btn pm-btn-secondary">
            ← Back to Media
          </button>
        </div>

        {successMsg && <div style={{ padding: 12, borderRadius: 8, background: "#ecfdf5", color: "#065f46", marginBottom: 14, fontWeight: 600 }}>{successMsg}</div>}
        {errorMsg && <div style={{ padding: 12, borderRadius: 8, background: "#fef2f2", color: "#b91c1c", marginBottom: 14, fontWeight: 600 }}>{errorMsg}</div>}

        <form onSubmit={handleSave} className="pm-card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14 }}>
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Media Type</label>
              <select className="pm-input" value={draft.mediaType} onChange={(e) => setDraft({ ...draft, mediaType: e.target.value as "image" | "video" })}>
                <option value="image">Image</option>
                <option value="video">Video</option>
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Display Order</label>
              <input type="number" min={0} className="pm-input" value={draft.displayOrder} onChange={(e) => setDraft({ ...draft, displayOrder: Number(e.target.value) || 0 })} />
            </div>
          </div>

          <div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" onChange={handleUpload} style={{ display: "none" }} />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="pm-btn pm-btn-secondary">
              {uploading ? "Uploading to Cloudinary..." : "Upload Image or Video (Cloudinary)"}
            </button>
          </div>

          <div>
            <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Media URL</label>
            <input className="pm-input" value={draft.mediaUrl} onChange={(e) => setDraft({ ...draft, mediaUrl: e.target.value })} required placeholder="https://res.cloudinary.com/..." />
          </div>

          <div>
            <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Title</label>
            <input className="pm-input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} required maxLength={100} />
          </div>

          <div>
            <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Caption / Subtitle</label>
            <input className="pm-input" value={draft.caption} onChange={(e) => setDraft({ ...draft, caption: e.target.value })} maxLength={200} />
          </div>

          <div>
            <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Product Link URL</label>
            <input className="pm-input" value={draft.productHref} onChange={(e) => setDraft({ ...draft, productHref: e.target.value })} placeholder="/products" />
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, fontSize: 13.5 }}>
            <input type="checkbox" checked={draft.isActive} onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })} />
            Active on Homepage
          </label>

          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <button type="button" onClick={() => setViewMode("list")} className="pm-btn pm-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving || uploading} className="pm-btn pm-btn-primary">
              {saving ? "Saving..." : "Save Media"}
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
          <h1 style={{ fontSize: 24, fontWeight: 900, margin: "4px 0 4px" }}>CLASPO in Action</h1>
          <p style={{ fontSize: 13.5, color: "#6b7280", margin: 0 }}>Manage showcase videos and images, captions, display order, and visibility.</p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <Link href="/secure-product-manager/manage-dashboard" className="pm-btn pm-btn-secondary" style={{ textDecoration: "none" }}>
            ← Back to Manage Dashboard
          </Link>
          <button type="button" onClick={openCreate} className="pm-btn pm-btn-primary">+ Add Media</button>
        </div>
      </div>

      {successMsg && <div style={{ padding: 12, borderRadius: 8, background: "#ecfdf5", color: "#065f46", marginBottom: 14, fontWeight: 600 }}>{successMsg}</div>}
      {errorMsg && <div style={{ padding: 12, borderRadius: 8, background: "#fef2f2", color: "#b91c1c", marginBottom: 14, fontWeight: 600 }}>{errorMsg}</div>}

      <div className="pm-card" style={{ padding: 0, overflow: "hidden" }}>
        {items.length === 0 ? (
          <div style={{ padding: 48, textAlign: "center", color: "#6b7280" }}>No CLASPO in Action media items found.</div>
        ) : (
          <>
            <div className="pm-desktop-table pm-table-wrap">
              <table className="pm-table">
                <thead>
                  <tr>
                    <th>Preview</th>
                    <th>Title &amp; Caption</th>
                    <th>Type</th>
                    <th>Order</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedItems.map((item) => (
                    <tr key={item.id}>
                      <td>
                        {item.mediaType === "image" ? (
                          <img src={item.mediaUrl} alt={item.title} style={{ width: 42, height: 56, borderRadius: 6, objectFit: "cover" }} />
                        ) : (
                          <img src={item.posterUrl || item.mediaUrl} alt={item.title} style={{ width: 42, height: 56, borderRadius: 6, objectFit: "cover", background: "#17191c" }} />
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700 }}>{item.title}</div>
                        {item.caption && <div style={{ fontSize: 12, color: "#6b7280" }}>{item.caption}</div>}
                      </td>
                      <td style={{ textTransform: "uppercase", fontSize: 12, fontWeight: 700 }}>{item.mediaType}</td>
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
                    <div>
                      <div style={{ fontWeight: 800 }}>{item.title}</div>
                      <div style={{ fontSize: 12, color: "#6b7280" }}>{item.mediaType.toUpperCase()} · Order: {item.displayOrder}</div>
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 700, color: item.isActive ? "#065f46" : "#4b5563" }}>
                      {item.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
                    <button type="button" onClick={() => openEdit(item)} className="pm-btn pm-btn-secondary" style={{ padding: "6px 10px", fontSize: 12.5 }}>Edit</button>
                    <button type="button" onClick={() => handleToggle(item)} disabled={togglingId === item.id} className="pm-btn pm-btn-secondary" style={{ padding: "6px 10px", fontSize: 12.5 }}>
                      {item.isActive ? "Deactivate" : "Activate"}
                    </button>
                    <button type="button" onClick={() => setConfirmDelete(item)} className="pm-btn pm-btn-secondary" style={{ padding: "6px 10px", fontSize: 12.5, color: "#b91c1c" }}>Delete</button>
                  </div>
                </div>
              ))}
            </div>

            <PaginationControls pagination={pagination} onPageChange={setPage} itemLabel="media items" />
          </>
        )}
      </div>

      {confirmDelete && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(17,24,39,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 80 }}>
          <div style={{ background: "#ffffff", borderRadius: 14, padding: 22, maxWidth: 400, width: "100%" }}>
            <h2 style={{ fontSize: 16, fontWeight: 800, margin: "0 0 8px" }}>Delete Media Item?</h2>
            <p style={{ fontSize: 13.5, color: "#6b7280", margin: "0 0 16px" }}>
              Delete <strong>{confirmDelete.title}</strong>?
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
