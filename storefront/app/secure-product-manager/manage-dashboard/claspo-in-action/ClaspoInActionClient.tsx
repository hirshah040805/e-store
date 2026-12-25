"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import PaginationControls from "@/components/PaginationControls"
import { paginateItems } from "@/lib/pagination"
import {
  buildSelectionMap,
  getLowestAvailablePosition,
  MAX_HOMEPAGE_ITEMS,
  serializeSelectionMap,
  validateSelectionEntries,
} from "@/lib/selection-positions"
import type { ClaspoInActionData, SelectableProductOption } from "@/lib/db/manage-sections"

const PAGE_SIZE = 5
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"]
const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"]
const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const MAX_VIDEO_BYTES = 100 * 1024 * 1024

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

export default function ClaspoInActionClient({
  initialItems,
  products = [],
}: {
  initialItems: ClaspoInActionData[]
  products?: SelectableProductOption[]
}) {
  const productRedirectOptions = useMemo(
    () =>
      products
        .filter((p) => p.status === "Active")
        .map((p) => ({
          productId: p.productId,
          slug: p.slug,
          label: p.productName,
          href: `/products/${encodeURIComponent(p.slug || p.productId)}`,
        })),
    [products]
  )

  const resolveRedirectHref = (rawHref: string): string => {
    const trimmed = (rawHref || "").trim()
    if (!trimmed || trimmed === "/products") return "/products"
    if (trimmed.startsWith("/products/")) {
      const slugOrId = decodeURIComponent(trimmed.slice("/products/".length).split(/[?#]/)[0] || "")
      const matched = productRedirectOptions.find(
        (opt) => opt.href === trimmed || opt.slug === slugOrId || opt.productId === slugOrId
      )
      if (matched) return matched.href
    }
    return trimmed
  }

  const [items, setItems] = useState<ClaspoInActionData[]>(initialItems)
  const [uploadProgress, setUploadProgress] = useState<number>(0)
  const [savedSelectionMap, setSavedSelectionMap] = useState<Record<string, number>>(() =>
    buildSelectionMap(initialItems)
  )
  const [selectionMap, setSelectionMap] = useState<Record<string, number>>(() =>
    buildSelectionMap(initialItems)
  )
  const [savingSelection, setSavingSelection] = useState(false)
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

  const selectedCount = Object.keys(selectionMap).length
  const limitReached = selectedCount >= MAX_HOMEPAGE_ITEMS
  const isSelectionDirty =
    viewMode === "list" &&
    serializeSelectionMap(selectionMap) !== serializeSelectionMap(savedSelectionMap)

  useEffect(() => {
    if (!isSelectionDirty) return
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [isSelectionDirty])

  const { items: pagedItems, pagination } = useMemo(
    () => paginateItems(items, page, PAGE_SIZE),
    [items, page]
  )

  const handleToggleSelect = (id: string) => {
    setErrorMsg("")
    setSuccessMsg("")
    setSelectionMap((prev) => {
      if (id in prev) {
        const next = { ...prev }
        delete next[id]
        return next
      }
      if (Object.keys(prev).length >= MAX_HOMEPAGE_ITEMS) {
        setErrorMsg("You can select a maximum of 6 items for the homepage.")
        return prev
      }
      const nextPos = getLowestAvailablePosition(prev)
      if (nextPos === null) {
        setErrorMsg("You can select a maximum of 6 items for the homepage.")
        return prev
      }
      return { ...prev, [id]: nextPos }
    })
  }

  const handleSaveSelection = async () => {
    setErrorMsg("")
    setSuccessMsg("")
    const entries = Object.entries(selectionMap)
      .sort((a, b) => a[1] - b[1])
      .map(([id, displayOrder]) => ({ id, displayOrder }))
    const err = validateSelectionEntries(entries)
    if (err) {
      setErrorMsg(err)
      return
    }
    setSavingSelection(true)
    try {
      const res = await fetch("/api/product-manager/manage-dashboard/claspo-in-action", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: entries }),
      })
      const data = await res.json()
      if (!res.ok || !Array.isArray(data?.items)) {
        throw new Error(data?.error || "Failed to save selection")
      }
      setItems(data.items)
      const nextMap = buildSelectionMap(data.items)
      setSavedSelectionMap(nextMap)
      setSelectionMap(nextMap)
      setSuccessMsg(`Saved ${entries.length} active CLASPO in Action item(s).`)
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Failed to save selection")
    } finally {
      setSavingSelection(false)
    }
  }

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
    setSuccessMsg("")

    const mime = (file.type || "").toLowerCase()
    const ext = (file.name || "").split(".").pop()?.toLowerCase() || ""
    const isVideo = ALLOWED_VIDEO_TYPES.includes(mime) || (!mime && ["mp4", "mov", "webm"].includes(ext))
    const isImage = ALLOWED_IMAGE_TYPES.includes(mime) || (!mime && ["jpg", "jpeg", "png", "webp"].includes(ext))

    if (!isVideo && !isImage) {
      setErrorMsg("Unsupported format. Allowed: MP4, MOV, WebM for videos; JPG, PNG, WebP for images.")
      return
    }
    if (isImage && file.size > MAX_IMAGE_BYTES) {
      setErrorMsg("Image exceeds maximum size limit of 10MB.")
      return
    }
    if (isVideo && file.size > MAX_VIDEO_BYTES) {
      setErrorMsg("Video exceeds maximum size limit of 100MB.")
      return
    }

    const resourceType: "image" | "video" = isVideo ? "video" : "image"
    setUploading(true)
    setUploadProgress(0)
    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("productId", "claspo_in_action")
      formData.append("resourceType", resourceType)

      const data = await new Promise<{ media?: { url: string; publicId?: string; thumbnail?: string }; error?: string }>(
        (resolve, reject) => {
          const xhr = new XMLHttpRequest()
          xhr.open("POST", "/api/product-manager/upload")
          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable) {
              setUploadProgress(Math.round((ev.loaded / ev.total) * 100))
            }
          }
          xhr.onload = () => {
            try {
              const parsed = JSON.parse(xhr.responseText || "{}")
              if (xhr.status >= 200 && xhr.status < 300) resolve(parsed)
              else reject(new Error(parsed.error || "Upload failed"))
            } catch {
              reject(new Error("Invalid upload response"))
            }
          }
          xhr.onerror = () => reject(new Error("Network error during upload"))
          xhr.send(formData)
        }
      )

      if (!data?.media?.url) throw new Error(data?.error || "Upload failed")
      setDraft((prev) => ({
        ...prev,
        mediaType: resourceType,
        mediaUrl: data.media!.url,
        mediaPublicId: data.media!.publicId || "",
        posterUrl: resourceType === "video" ? data.media!.thumbnail || prev.posterUrl : "",
      }))
      setSuccessMsg(`${isVideo ? "Video" : "Image"} uploaded to Cloudinary.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Upload failed")
    } finally {
      setUploading(false)
      setUploadProgress(0)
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
      const nextList = [...(isCreate ? [...items, saved] : items.map((x) => (x.id === saved.id ? saved : x)))].sort(
        (a, b) => a.displayOrder - b.displayOrder
      )
      setItems(nextList)
      const nextMap = buildSelectionMap(nextList)
      setSavedSelectionMap(nextMap)
      setSelectionMap(nextMap)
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
          <div>
            <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Media Type</label>
            <select className="pm-input" value={draft.mediaType} onChange={(e) => setDraft({ ...draft, mediaType: e.target.value as "image" | "video" })}>
              <option value="image">Image</option>
              <option value="video">Video</option>
            </select>
          </div>

          <div>
            <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
              {draft.mediaType === "video" ? "Video Upload (Cloudinary)" : "Image Upload (Cloudinary)"}
            </label>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
              onChange={handleUpload}
              style={{ display: "none" }}
            />
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
              <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="pm-btn pm-btn-secondary">
                {uploading
                  ? `Uploading... ${uploadProgress}%`
                  : draft.mediaUrl
                  ? `Replace ${draft.mediaType === "video" ? "Video" : "Image"}`
                  : `Upload ${draft.mediaType === "video" ? "Video" : "Image"}`}
              </button>
              <span style={{ fontSize: 12, color: "#6b7280" }}>
                MP4, MOV, WebM (up to 100MB) or JPG, PNG, WebP (up to 10MB)
              </span>
            </div>

            {uploading && (
              <div style={{ marginTop: 10, height: 6, borderRadius: 999, background: "#e5e7eb", overflow: "hidden" }}>
                <div style={{ width: `${uploadProgress}%`, height: "100%", background: "#d40027", transition: "width 0.15s ease" }} />
              </div>
            )}

            {draft.mediaUrl && (
              <div style={{ marginTop: 12, width: 180, aspectRatio: "9 / 16", borderRadius: 12, overflow: "hidden", background: "#17191c", border: "1px solid #e5e7eb" }}>
                {draft.mediaType === "video" ? (
                  <video
                    key={draft.mediaUrl}
                    src={draft.mediaUrl}
                    poster={draft.posterUrl || undefined}
                    controls
                    playsInline
                    preload="metadata"
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                  />
                ) : (
                  <img
                    src={draft.mediaUrl}
                    alt={draft.title || "Media preview"}
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                  />
                )}
              </div>
            )}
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
            <label htmlFor="cia-product-redirect" style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
              Product Redirect
            </label>
            <select
              id="cia-product-redirect"
              className="pm-input"
              value={resolveRedirectHref(draft.productHref)}
              onChange={(e) => setDraft({ ...draft, productHref: e.target.value })}
              required
            >
              <option value="/products">Product Page</option>
              {productRedirectOptions.map((opt) => (
                <option key={opt.productId} value={opt.href}>
                  {opt.label}
                </option>
              ))}
              {resolveRedirectHref(draft.productHref) !== "/products" &&
                !productRedirectOptions.some((opt) => opt.href === resolveRedirectHref(draft.productHref)) && (
                  <option value={resolveRedirectHref(draft.productHref)} disabled>
                    Unavailable / Deleted Product ({draft.productHref})
                  </option>
                )}
            </select>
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
          <button
            type="button"
            onClick={handleSaveSelection}
            disabled={savingSelection || !isSelectionDirty}
            className="pm-btn pm-btn-primary"
          >
            {savingSelection ? "Saving..." : "Save Selection"}
          </button>
          <button type="button" onClick={openCreate} className="pm-btn pm-btn-secondary">+ Add Media</button>
        </div>
      </div>

      <div className="pm-card" style={{ padding: "12px 18px", marginBottom: 16, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <span style={{ padding: "5px 12px", borderRadius: 999, fontSize: 12.5, fontWeight: 800, background: limitReached ? "#fff4f5" : "#ecfdf5", color: limitReached ? "#d40027" : "#065f46", border: limitReached ? "1px solid #f5c2c7" : "1px solid #a7f3d0" }}>
            Selected Items: {selectedCount}/{MAX_HOMEPAGE_ITEMS}
          </span>
          {limitReached && (
            <span style={{ fontSize: 13, fontWeight: 700, color: "#b91c1c" }}>
              You can select a maximum of 6 items for the homepage.
            </span>
          )}
        </div>
        {isSelectionDirty && (
          <span style={{ fontSize: 12.5, fontWeight: 700, color: "#92400e" }}>
            Unsaved selection changes — click Save Selection.
          </span>
        )}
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
                    <th style={{ width: 48 }}>Select</th>
                    <th>Preview</th>
                    <th>Title &amp; Caption</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedItems.map((item) => {
                    const isSelected = item.id in selectionMap
                    const checkboxDisabled = !isSelected && limitReached
                    return (
                    <tr key={item.id} style={{ background: isSelected ? "#fff4f5" : undefined }}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Select ${item.title}`}
                          checked={isSelected}
                          disabled={checkboxDisabled}
                          onChange={() => handleToggleSelect(item.id)}
                          style={{ width: 18, height: 18, cursor: checkboxDisabled ? "not-allowed" : "pointer", accentColor: "#d40027" }}
                        />
                      </td>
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
                      <td>
                        <span style={{ padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700, background: isSelected ? "#ecfdf5" : "#f3f4f6", color: isSelected ? "#065f46" : "#4b5563" }}>
                          {isSelected ? `Position ${selectionMap[item.id]}` : "Inactive"}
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
                  )})}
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
