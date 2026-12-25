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
import { DEFAULT_HERO_BANNER, type HeroBannerData } from "@/lib/db/hero-banner"
import type { SelectableProductOption } from "@/lib/db/manage-sections"

const HEX_COLOR_REGEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/
const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"]
const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const PAGE_SIZE = 5

interface ManageDashboardClientProps {
  initialBanners: HeroBannerData[]
  products?: SelectableProductOption[]
}

function normalizeHexInput(val: string): string {
  const trimmed = val.trim()
  if (!trimmed) return "#"
  return trimmed.startsWith("#") ? trimmed : `#${trimmed}`
}

function formatDate(iso?: string): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

function makeBlankBanner(): HeroBannerData {
  return {
    ...DEFAULT_HERO_BANNER,
    id: "",
    name: "",
    isActive: true,
  }
}

export default function ManageDashboardClient({
  initialBanners,
  products = [],
}: ManageDashboardClientProps) {
  const productUrlOptions = useMemo(() => {
    const active = products
      .filter((p) => p.status === "Active")
      .map((p) => ({
        productId: p.productId,
        slug: p.slug,
        label: p.productName,
        href: `/products/${encodeURIComponent(p.slug || p.productId)}`,
      }))
    return active
  }, [products])

  const resolveDropdownHref = (rawHref: string): string => {
    const trimmed = (rawHref || "").trim()
    if (!trimmed || trimmed === "/products") return "/products"
    if (trimmed.startsWith("/products/")) {
      const slugOrId = decodeURIComponent(trimmed.slice("/products/".length).split(/[?#]/)[0] || "")
      const matched = productUrlOptions.find(
        (opt) => opt.href === trimmed || opt.slug === slugOrId || opt.productId === slugOrId
      )
      if (matched) return matched.href
    }
    return trimmed
  }
  const [banners, setBanners] = useState<HeroBannerData[]>(initialBanners)
  const [savedSelectionMap, setSavedSelectionMap] = useState<Record<string, number>>(() =>
    buildSelectionMap(initialBanners)
  )
  const [selectionMap, setSelectionMap] = useState<Record<string, number>>(() =>
    buildSelectionMap(initialBanners)
  )
  const [savingSelection, setSavingSelection] = useState(false)
  const [viewMode, setViewMode] = useState<"list" | "create" | "edit">("list")
  const [editingOriginal, setEditingOriginal] = useState<HeroBannerData>(makeBlankBanner())
  const [draft, setDraft] = useState<HeroBannerData>(makeBlankBanner())
  const [isPrimary, setIsPrimary] = useState(false)
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop")
  const [page, setPage] = useState(1)

  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [confirmDeleteBanner, setConfirmDeleteBanner] = useState<HeroBannerData | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const [successMsg, setSuccessMsg] = useState("")
  const [errorMsg, setErrorMsg] = useState("")

  const previewRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { items: pagedBanners, pagination } = useMemo(
    () => paginateItems(banners, page, PAGE_SIZE),
    [banners, page]
  )

  const selectedCount = Object.keys(selectionMap).length
  const limitReached = selectedCount >= MAX_HOMEPAGE_ITEMS
  const isSelectionDirty =
    viewMode === "list" &&
    serializeSelectionMap(selectionMap) !== serializeSelectionMap(savedSelectionMap)

  const initialIsPrimary = Boolean(editingOriginal.id && editingOriginal.isActive && editingOriginal.displayOrder === 1)
  const isFormDirty =
    viewMode !== "list" &&
    (isPrimary !== initialIsPrimary ||
      draft.name !== editingOriginal.name ||
      draft.isActive !== editingOriginal.isActive ||
      draft.textAlign !== editingOriginal.textAlign ||
      draft.displayOrder !== editingOriginal.displayOrder ||
      draft.imageUrl !== editingOriginal.imageUrl ||
      draft.imagePublicId !== editingOriginal.imagePublicId ||
      draft.bgColor !== editingOriginal.bgColor ||
      draft.line1Text !== editingOriginal.line1Text ||
      draft.line1Color !== editingOriginal.line1Color ||
      draft.line2Text !== editingOriginal.line2Text ||
      draft.line2Color !== editingOriginal.line2Color ||
      draft.line3Text !== editingOriginal.line3Text ||
      draft.line3Color !== editingOriginal.line3Color ||
      draft.line4Text !== editingOriginal.line4Text ||
      draft.line4Color !== editingOriginal.line4Color ||
      draft.ctaText !== editingOriginal.ctaText ||
      draft.ctaTextColor !== editingOriginal.ctaTextColor ||
      draft.ctaBgColor !== editingOriginal.ctaBgColor ||
      draft.ctaHref !== editingOriginal.ctaHref)

  const isDirty = isFormDirty || isSelectionDirty

  useEffect(() => {
    if (!isDirty) return
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [isDirty])

  const openCreate = () => {
    const blank = makeBlankBanner()
    setEditingOriginal(blank)
    setDraft(blank)
    setIsPrimary(false)
    setSuccessMsg("")
    setErrorMsg("")
    setViewMode("create")
  }

  const openEdit = (banner: HeroBannerData) => {
    setEditingOriginal(banner)
    setDraft(banner)
    setIsPrimary(Boolean(banner.isActive && banner.displayOrder === 1))
    setSuccessMsg("")
    setErrorMsg("")
    setViewMode("edit")
  }

  const handleBackToList = () => {
    if (isDirty && !window.confirm("Discard unsaved banner changes?")) return
    setSuccessMsg("")
    setErrorMsg("")
    setViewMode("list")
  }

  const updateField = <K extends keyof HeroBannerData>(key: K, value: HeroBannerData[K]) => {
    setSuccessMsg("")
    setErrorMsg("")
    setDraft((prev) => ({ ...prev, [key]: value }))
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return

    setErrorMsg("")
    setSuccessMsg("")

    const mime = (file.type || "").toLowerCase()
    const ext = (file.name || "").split(".").pop()?.toLowerCase() || ""
    const validType =
      ALLOWED_TYPES.includes(mime) || (!mime && ["jpg", "jpeg", "png", "webp"].includes(ext))
    if (!validType) {
      setErrorMsg("Unsupported image format. Please upload a JPG, PNG, or WebP image.")
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErrorMsg("Image exceeds maximum size limit of 10MB.")
      return
    }

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("productId", "hero_banner")
      formData.append("resourceType", "image")

      const res = await fetch("/api/product-manager/upload", {
        method: "POST",
        body: formData,
      })
      const data = await res.json()
      if (!res.ok || !data?.media?.url) {
        throw new Error(data?.error || "Failed to upload banner image")
      }
      setDraft((prev) => ({
        ...prev,
        imageUrl: data.media.url,
        imagePublicId: data.media.publicId || "",
      }))
      setSuccessMsg("Image uploaded to Cloudinary. Save to apply changes.")
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to upload image")
    } finally {
      setUploading(false)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg("")
    setSuccessMsg("")

    if (!draft.name.trim()) {
      setErrorMsg("Banner name is required.")
      return
    }
    if (!draft.imageUrl.trim()) {
      setErrorMsg("Hero banner image is required.")
      return
    }
    if (!draft.ctaText.trim()) {
      setErrorMsg("Shop button text is required.")
      return
    }

    const colorChecks: Array<[string, string]> = [
      ["Banner background colour", draft.bgColor],
      ["Line 1 colour", draft.line1Color],
      ["Line 2 colour", draft.line2Color],
      ["Line 3 colour", draft.line3Color],
      ["Line 4 colour", draft.line4Color],
      ["Button text colour", draft.ctaTextColor],
      ["Button background colour", draft.ctaBgColor],
    ]
    for (const [label, hex] of colorChecks) {
      if (!HEX_COLOR_REGEX.test(hex.trim())) {
        setErrorMsg(`${label} must be a valid HEX code (e.g. #d40027).`)
        return
      }
    }

    setSaving(true)
    try {
      const isCreate = viewMode === "create"
      const payload = {
        ...(isCreate ? {} : { id: draft.id }),
        name: draft.name,
        imageUrl: draft.imageUrl,
        imagePublicId: draft.imagePublicId,
        bgColor: draft.bgColor,
        line1Text: draft.line1Text,
        line1Color: draft.line1Color,
        line2Text: draft.line2Text,
        line2Color: draft.line2Color,
        line3Text: draft.line3Text,
        line3Color: draft.line3Color,
        line4Text: draft.line4Text,
        line4Color: draft.line4Color,
        ctaText: draft.ctaText,
        ctaTextColor: draft.ctaTextColor,
        ctaBgColor: draft.ctaBgColor,
        ctaHref: draft.ctaHref,
        textAlign: draft.textAlign || "left",
        position: draft.position || "hero",
        displayOrder: Number(draft.displayOrder) || 0,
        isActive: isPrimary ? true : draft.isActive,
        isPrimary,
      }

      const res = await fetch("/api/product-manager/manage-dashboard", {
        method: isCreate ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || !data?.banner) {
        throw new Error(data?.error || "Failed to save banner")
      }

      const saved: HeroBannerData = data.banner
      const listRes = await fetch("/api/product-manager/manage-dashboard", { cache: "no-store" })
      const listData = await listRes.json().catch(() => null)
      const nextList: HeroBannerData[] = Array.isArray(listData?.banners)
        ? listData.banners
        : isCreate
        ? [saved, ...banners]
        : banners.map((b) => (b.id === saved.id ? saved : b))
      setBanners(nextList)
      const nextMap = buildSelectionMap(nextList)
      setSavedSelectionMap(nextMap)
      setSelectionMap(nextMap)
      setPage(1)
      setViewMode("list")
      setSuccessMsg(
        isCreate
          ? `Banner "${saved.name}" created successfully.`
          : `Banner "${saved.name}" updated successfully.`
      )
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save banner")
    } finally {
      setSaving(false)
    }
  }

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
      const res = await fetch("/api/product-manager/manage-dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: entries }),
      })
      const data = await res.json()
      if (!res.ok || !Array.isArray(data?.banners)) {
        throw new Error(data?.error || "Failed to save hero banner selection")
      }
      setBanners(data.banners)
      const nextMap = buildSelectionMap(data.banners)
      setSavedSelectionMap(nextMap)
      setSelectionMap(nextMap)
      setSuccessMsg(`Saved ${entries.length} active Hero Banner(s) for the homepage.`)
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Failed to save selection")
    } finally {
      setSavingSelection(false)
    }
  }

  const handleToggleStatus = async (banner: HeroBannerData) => {
    if (togglingId) return
    setErrorMsg("")
    setSuccessMsg("")
    setTogglingId(banner.id)
    try {
      const res = await fetch("/api/product-manager/manage-dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: banner.id, isActive: !banner.isActive }),
      })
      const data = await res.json()
      if (!res.ok || !data?.banner) {
        throw new Error(data?.error || "Failed to update banner status")
      }
      const updated: HeroBannerData = data.banner
      const listRes = await fetch("/api/product-manager/manage-dashboard", { cache: "no-store" })
      const listData = await listRes.json().catch(() => null)
      const nextList: HeroBannerData[] = Array.isArray(listData?.banners)
        ? listData.banners
        : banners.map((b) => (b.id === updated.id ? updated : b))
      setBanners(nextList)
      const nextMap = buildSelectionMap(nextList)
      setSavedSelectionMap(nextMap)
      setSelectionMap(nextMap)
      setSuccessMsg(
        `Banner "${updated.name}" is now ${updated.isActive ? "Active" : "Inactive"}.`
      )
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update banner status")
    } finally {
      setTogglingId(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!confirmDeleteBanner || deletingId) return
    const target = confirmDeleteBanner
    setErrorMsg("")
    setSuccessMsg("")
    setDeletingId(target.id)
    try {
      const res = await fetch(
        `/api/product-manager/manage-dashboard?id=${encodeURIComponent(target.id)}`,
        { method: "DELETE" }
      )
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data?.error || "Failed to delete banner")
      }
      const listRes = await fetch("/api/product-manager/manage-dashboard", { cache: "no-store" })
      const listData = await listRes.json().catch(() => null)
      const nextList: HeroBannerData[] = Array.isArray(listData?.banners)
        ? listData.banners
        : banners.filter((b) => b.id !== target.id)
      setBanners(nextList)
      const nextMap = buildSelectionMap(nextList)
      setSavedSelectionMap(nextMap)
      setSelectionMap(nextMap)
      setConfirmDeleteBanner(null)
      setSuccessMsg(`Banner "${target.name}" deleted successfully.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete banner")
      setConfirmDeleteBanner(null)
    } finally {
      setDeletingId(null)
    }
  }

  const handleReset = () => {
    setDraft(editingOriginal)
    setErrorMsg("")
    setSuccessMsg("Unsaved changes discarded.")
  }

  const handlePreviewJump = () => {
    previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const lineFields: Array<{
    label: string
    hint: string
    textKey: "line1Text" | "line2Text" | "line3Text" | "line4Text"
    colorKey: "line1Color" | "line2Color" | "line3Color" | "line4Color"
  }> = [
    { label: "Line 1 (Eyebrow)", hint: "Uppercase highlight above title", textKey: "line1Text", colorKey: "line1Color" },
    { label: "Line 2 (Headline 1)", hint: "Primary bold headline line", textKey: "line2Text", colorKey: "line2Color" },
    { label: "Line 3 (Headline 2)", hint: "Accent headline line", textKey: "line3Text", colorKey: "line3Color" },
    { label: "Line 4 (Subtitle)", hint: "Supporting description line", textKey: "line4Text", colorKey: "line4Color" },
  ]

  if (viewMode === "list") {
    return (
      <div className="md-page">
        <div className="md-header">
          <div>
            <div className="md-eyebrow">STOREFRONT APPEARANCE</div>
            <h1 className="md-title">Hero Image — Banner Management</h1>
            <p className="md-sub">
              Manage homepage Hero Banners. Active banners are eligible for display on the storefront; inactive banners remain hidden.
            </p>
          </div>
          <div className="md-top-actions">
            <Link
              href="/secure-product-manager/manage-dashboard"
              className="md-btn-secondary"
              style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}
            >
              ← Back to Manage Dashboard
            </Link>
            <button
              type="button"
              onClick={handleSaveSelection}
              disabled={savingSelection || !isSelectionDirty}
              className="md-btn-primary"
            >
              {savingSelection ? "Saving..." : "Save Selection"}
            </button>
            <button type="button" onClick={openCreate} className="md-btn-dark">
              + Add Banner
            </button>
          </div>
        </div>

        <div className="md-card" style={{ padding: "12px 18px", marginBottom: 16, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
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

        {successMsg && <div className="md-alert md-alert-success">{successMsg}</div>}
        {errorMsg && <div className="md-alert md-alert-error">{errorMsg}</div>}

        <div className="md-card" style={{ padding: 0, overflow: "hidden" }}>
          {banners.length === 0 ? (
            <div className="md-empty">
              <div className="md-empty-title">No Hero Banners Found</div>
              <p className="md-empty-sub">
                Create your first Hero Banner to customize the storefront homepage banner image, text lines, and Shop button.
              </p>
              <button type="button" onClick={openCreate} className="md-btn-primary">
                + Add Banner
              </button>
            </div>
          ) : (
            <>
              {/* Desktop & Tablet Table */}
              <div className="pm-desktop-table pm-table-wrap">
                <table className="pm-table">
                  <thead>
                    <tr>
                      <th style={{ width: 48 }}>Select</th>
                      <th>Banner Image</th>
                      <th>Banner Name</th>
                      <th>Banner Text</th>
                      <th>Button Text</th>
                      <th>Status</th>
                      <th>Last Updated</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedBanners.map((banner) => {
                      const isSelected = banner.id in selectionMap
                      const checkboxDisabled = !isSelected && limitReached
                      const lines = [
                        banner.line1Text,
                        banner.line2Text,
                        banner.line3Text,
                        banner.line4Text,
                      ].filter(Boolean)
                      return (
                        <tr key={banner.id} style={{ background: isSelected ? "#fff4f5" : undefined }}>
                          <td>
                            <input
                              type="checkbox"
                              aria-label={`Select ${banner.name}`}
                              checked={isSelected}
                              disabled={checkboxDisabled}
                              onChange={() => handleToggleSelect(banner.id)}
                              style={{ width: 18, height: 18, cursor: checkboxDisabled ? "not-allowed" : "pointer", accentColor: "#d40027" }}
                            />
                          </td>
                          <td>
                            <div className="md-table-thumb-wrap">
                              <img
                                src={banner.imageUrl}
                                alt={banner.name}
                                className="md-table-thumb"
                              />
                            </div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 700, color: "#111827" }}>{banner.name}</div>
                          </td>
                          <td>
                            <div className="md-table-lines">
                              {lines.length > 0 ? (
                                lines.map((line, i) => (
                                  <div key={i} className="md-table-line">
                                    {line}
                                  </div>
                                ))
                              ) : (
                                <span style={{ color: "#9ca3af" }}>No text lines</span>
                              )}
                            </div>
                          </td>
                          <td>
                            <span
                              className="md-cta-pill"
                              style={{
                                background: banner.ctaBgColor,
                                color: banner.ctaTextColor,
                              }}
                            >
                              {banner.ctaText}
                            </span>
                          </td>
                          <td>
                            <span className={`md-status ${isSelected ? "is-active" : "is-inactive"}`}>
                              {isSelected
                                ? selectionMap[banner.id] === 1
                                  ? "Primary (Pos 1)"
                                  : `Position ${selectionMap[banner.id]}`
                                : "Inactive"}
                            </span>
                          </td>
                          <td style={{ whiteSpace: "nowrap", color: "#4b5563" }}>
                            {formatDate(banner.updatedAt)}
                          </td>
                          <td>
                            <div className="md-row-actions">
                              <button
                                type="button"
                                onClick={() => openEdit(banner)}
                                className="md-action-btn"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(banner)}
                                disabled={togglingId === banner.id}
                                className="md-action-btn"
                              >
                                {togglingId === banner.id
                                  ? "Updating..."
                                  : banner.isActive
                                  ? "Deactivate"
                                  : "Activate"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteBanner(banner)}
                                disabled={deletingId === banner.id}
                                className="md-action-btn is-danger"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards (< 768px) */}
              <div className="pm-mobile-cards" style={{ padding: 14 }}>
                {pagedBanners.map((banner) => {
                  const isSelected = banner.id in selectionMap
                  const checkboxDisabled = !isSelected && limitReached
                  const lines = [
                    banner.line1Text,
                    banner.line2Text,
                    banner.line3Text,
                    banner.line4Text,
                  ].filter(Boolean)
                  return (
                    <div key={banner.id} className="pm-mobile-card" style={{ background: isSelected ? "#fff4f5" : "#ffffff" }}>
                      <div className="pm-mobile-card-head">
                        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                          <input
                            type="checkbox"
                            aria-label={`Select ${banner.name}`}
                            checked={isSelected}
                            disabled={checkboxDisabled}
                            onChange={() => handleToggleSelect(banner.id)}
                            style={{ width: 18, height: 18, flexShrink: 0, accentColor: "#d40027" }}
                          />
                          <img
                            src={banner.imageUrl}
                            alt={banner.name}
                            className="md-table-thumb"
                            style={{ width: 64, height: 36, flexShrink: 0 }}
                          />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 800, color: "#111827", fontSize: 14 }}>
                              {banner.name}
                            </div>
                            <div style={{ fontSize: 12, color: "#6b7280" }}>
                              Updated {formatDate(banner.updatedAt)}
                            </div>
                          </div>
                        </div>
                        <span className={`md-status ${isSelected ? "is-active" : "is-inactive"}`}>
                          {isSelected
                            ? selectionMap[banner.id] === 1
                              ? "Primary (Pos 1)"
                              : `Pos ${selectionMap[banner.id]}`
                            : "Inactive"}
                        </span>
                      </div>

                      <div className="md-table-lines" style={{ marginBottom: 10 }}>
                        {lines.length > 0 ? (
                          lines.map((line, i) => (
                            <div key={i} className="md-table-line">
                              {line}
                            </div>
                          ))
                        ) : (
                          <span style={{ color: "#9ca3af", fontSize: 12.5 }}>No text lines</span>
                        )}
                      </div>

                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 12 }}>
                        <span style={{ fontSize: 12, color: "#6b7280", fontWeight: 600 }}>Button:</span>
                        <span
                          className="md-cta-pill"
                          style={{ background: banner.ctaBgColor, color: banner.ctaTextColor }}
                        >
                          {banner.ctaText}
                        </span>
                      </div>

                      <div className="md-row-actions" style={{ justifyContent: "flex-start" }}>
                        <button
                          type="button"
                          onClick={() => openEdit(banner)}
                          className="md-action-btn"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(banner)}
                          disabled={togglingId === banner.id}
                          className="md-action-btn"
                        >
                          {togglingId === banner.id
                            ? "Updating..."
                            : banner.isActive
                            ? "Deactivate"
                            : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteBanner(banner)}
                          disabled={deletingId === banner.id}
                          className="md-action-btn is-danger"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>

              <PaginationControls
                pagination={pagination}
                onPageChange={setPage}
                itemLabel="banners"
              />
            </>
          )}
        </div>

        {/* Delete Confirmation Dialog */}
        {confirmDeleteBanner && (
          <div className="md-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="delete-banner-title">
            <div className="md-modal">
              <h2 id="delete-banner-title" className="md-card-title" style={{ marginBottom: 8 }}>
                Delete Hero Banner?
              </h2>
              <p className="md-help" style={{ marginBottom: 18 }}>
                Are you sure you want to delete <strong>{confirmDeleteBanner.name}</strong>? This action cannot be undone.
              </p>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteBanner(null)}
                  disabled={Boolean(deletingId)}
                  className="md-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={Boolean(deletingId)}
                  className="md-btn-primary"
                >
                  {deletingId ? "Deleting..." : "Confirm Delete"}
                </button>
              </div>
            </div>
          </div>
        )}

        <style jsx>{sharedStyles}</style>
      </div>
    )
  }

  return (
    <div className="md-page">
      <div className="md-header">
        <div>
          <div className="md-eyebrow">STOREFRONT APPEARANCE</div>
          <h1 className="md-title">
            {viewMode === "create" ? "Add Hero Banner" : `Edit Banner: ${editingOriginal.name}`}
          </h1>
          <p className="md-sub">
            Customize the homepage Hero Banner image, 4 text lines, colours, and Shop button with live desktop &amp; mobile preview.
          </p>
        </div>
        <div className="md-top-actions">
          <button type="button" onClick={handleBackToList} className="md-btn-secondary">
            ← Back to Banners
          </button>
          <button type="button" onClick={handlePreviewJump} className="md-btn-secondary">
            Preview
          </button>
          <button type="button" onClick={handleReset} disabled={!isDirty || saving} className="md-btn-secondary">
            Reset Changes
          </button>
          <button type="submit" form="hero-banner-form" disabled={saving || uploading} className="md-btn-primary">
            {saving ? "Saving..." : viewMode === "create" ? "Create Banner" : "Save Changes"}
          </button>
        </div>
      </div>

      {isDirty && (
        <div className="md-alert md-alert-warn">
          You have unsaved changes. Click <strong>{viewMode === "create" ? "Create Banner" : "Save Changes"}</strong> to publish or <strong>Reset Changes</strong> to discard.
        </div>
      )}
      {successMsg && <div className="md-alert md-alert-success">{successMsg}</div>}
      {errorMsg && <div className="md-alert md-alert-error">{errorMsg}</div>}

      {/* ── Live Preview Section ── */}
      <div ref={previewRef} className="md-card" style={{ marginBottom: 24 }}>
        <div className="md-preview-bar">
          <div>
            <h2 className="md-card-title" style={{ marginBottom: 2 }}>Live Hero Banner Preview</h2>
            <p style={{ fontSize: 12.5, color: "#6B7280", margin: 0 }}>
              Updates immediately as you edit text, colours, or upload a new banner image.
            </p>
          </div>
          <div className="md-mode-tabs">
            <button
              type="button"
              onClick={() => setPreviewMode("desktop")}
              className={`md-mode-tab${previewMode === "desktop" ? " active" : ""}`}
            >
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode("mobile")}
              className={`md-mode-tab${previewMode === "mobile" ? " active" : ""}`}
            >
              Mobile (375px)
            </button>
          </div>
        </div>

        <div className={`md-preview-frame ${previewMode === "mobile" ? "is-mobile" : ""}`}>
          <section
            style={{
              position: "relative",
              width: "100%",
              containerType: "inline-size",
              background: "transparent",
              overflow: "hidden",
              borderRadius: 12,
            }}
          >
            {draft.imageUrl && (
              <img
                src={draft.imageUrl}
                alt="Hero Banner Preview"
                style={{
                  width: "100%",
                  height: "auto",
                  display: "block",
                }}
              />
            )}
            <div
              style={{
                position: draft.imageUrl ? "absolute" : "relative",
                inset: draft.imageUrl ? 0 : undefined,
                zIndex: 2,
                width: "100%",
                display: "flex",
                alignItems: "center",
                padding: "clamp(16px, 4cqi, 48px)",
                boxSizing: "border-box",
              }}
            >
              <div
                style={{
                  width: "100%",
                  maxWidth: "clamp(240px, 50cqi, 560px)",
                  marginLeft: draft.textAlign === "right" ? "auto" : 0,
                  textAlign: draft.textAlign === "right" ? "right" : "left",
                }}
              >
                {draft.line1Text && (
                  <div
                    style={{
                      fontSize: "clamp(10px, 1.1cqi, 13px)",
                      fontWeight: 700,
                      letterSpacing: "0.06em",
                      textTransform: "uppercase",
                      color: HEX_COLOR_REGEX.test(draft.line1Color) ? draft.line1Color : "#d92e09",
                      marginBottom: "clamp(4px, 0.8cqi, 12px)",
                    }}
                  >
                    {draft.line1Text}
                  </div>
                )}
                {(draft.line2Text || draft.line3Text) && (
                  <h2
                    style={{
                      fontSize: "clamp(18px, 4cqi, 48px)",
                      fontWeight: 800,
                      lineHeight: 1.06,
                      letterSpacing: "-0.03em",
                      margin: "0 0 clamp(6px, 1cqi, 14px)",
                    }}
                  >
                    {draft.line2Text && (
                      <span style={{ color: HEX_COLOR_REGEX.test(draft.line2Color) ? draft.line2Color : "#211c1d", display: "block" }}>
                        {draft.line2Text}
                      </span>
                    )}
                    {draft.line3Text && (
                      <span style={{ color: HEX_COLOR_REGEX.test(draft.line3Color) ? draft.line3Color : "#d92e09", display: "block" }}>
                        {draft.line3Text}
                      </span>
                    )}
                  </h2>
                )}
                {draft.line4Text && (
                  <p
                    style={{
                      fontSize: "clamp(11px, 1.3cqi, 15px)",
                      color: HEX_COLOR_REGEX.test(draft.line4Color) ? draft.line4Color : "#51463f",
                      lineHeight: 1.5,
                      maxWidth: "clamp(200px, 38cqi, 440px)",
                      margin: draft.textAlign === "right" ? "0 0 clamp(10px, 1.8cqi, 24px) auto" : "0 0 clamp(10px, 1.8cqi, 24px)",
                      fontWeight: 400,
                    }}
                  >
                    {draft.line4Text}
                  </p>
                )}
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    height: "clamp(30px, 3.6cqi, 44px)",
                    padding: "0 clamp(14px, 2cqi, 24px)",
                    borderRadius: 999,
                    background: HEX_COLOR_REGEX.test(draft.ctaBgColor) ? draft.ctaBgColor : "#d40027",
                    color: HEX_COLOR_REGEX.test(draft.ctaTextColor) ? draft.ctaTextColor : "#ffffff",
                    fontSize: "clamp(11px, 1.1cqi, 14px)",
                    fontWeight: 600,
                  }}
                >
                  {draft.ctaText || "SHOP NOW"}
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* ── Editor Form ── */}
      <form id="hero-banner-form" onSubmit={handleSave} className="md-editor-grid">
        <div className="md-card md-span-2">
          <h2 className="md-card-title">Banner Identity &amp; Status</h2>
          <div className="md-color-pair">
            <div className="md-field">
              <label htmlFor="banner-name" className="md-label">Banner Name</label>
              <input
                id="banner-name"
                className="md-input"
                value={draft.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder="e.g. Travel Edition Q4"
                maxLength={80}
                required
              />
            </div>
            <div className="md-field">
              <label htmlFor="banner-text-align" className="md-label">Text Alignment</label>
              <select
                id="banner-text-align"
                className="md-input"
                value={draft.textAlign === "right" ? "right" : "left"}
                onChange={(e) => updateField("textAlign", e.target.value === "right" ? "right" : "left")}
              >
                <option value="left">Left</option>
                <option value="right">Right</option>
              </select>
            </div>
            <div className="md-field" style={{ justifyContent: "flex-end", gap: 8 }}>
              <label className="md-checkbox-row">
                <input
                  type="checkbox"
                  checked={isPrimary}
                  onChange={(e) => {
                    const checked = e.target.checked
                    setIsPrimary(checked)
                    if (checked) updateField("isActive", true)
                  }}
                />
                <span>Primary (Always displayed first on homepage)</span>
              </label>
              <label className="md-checkbox-row">
                <input
                  type="checkbox"
                  checked={draft.isActive}
                  onChange={(e) => {
                    const checked = e.target.checked
                    updateField("isActive", checked)
                    if (!checked) setIsPrimary(false)
                  }}
                />
                <span>Active (eligible for homepage display)</span>
              </label>
            </div>
          </div>
        </div>

        {/* Hero Banner Image */}
        <div className="md-card">
          <h2 className="md-card-title">Hero Banner Image</h2>
          <p className="md-help">
            Recommended wide landscape image (JPG, PNG, or WebP up to 10MB). Preserves the homepage full-bleed aspect ratio without distortion.
          </p>

          <div className="md-img-box">
            {draft.imageUrl ? (
              <img src={draft.imageUrl} alt="Current Hero Banner" className="md-img-thumb" />
            ) : (
              <span style={{ color: "#9CA3AF", fontSize: 13 }}>No image selected</span>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImageUpload}
            style={{ display: "none" }}
          />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14 }}>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="md-btn-dark"
            >
              {uploading ? "Uploading to Cloudinary..." : "Upload New Banner Image"}
            </button>
          </div>
        </div>

        {/* Shop Button Customization */}
        <div className="md-card">
          <h2 className="md-card-title">Shop Button Customization</h2>
          <p className="md-help">
            Preserves the existing pill shape, size, and <code>/products</code> destination while letting you customize label and colours.
          </p>

          <div className="md-color-pair">
            <div className="md-field">
              <label htmlFor="cta-text" className="md-label">Button Text</label>
              <input
                id="cta-text"
                className="md-input"
                value={draft.ctaText}
                onChange={(e) => updateField("ctaText", e.target.value)}
                placeholder="SHOP NOW"
                maxLength={40}
                required
              />
            </div>
            <div className="md-field">
              <label htmlFor="cta-href" className="md-label">Product URL</label>
              <select
                id="cta-href"
                className="md-input"
                value={resolveDropdownHref(draft.ctaHref)}
                onChange={(e) => updateField("ctaHref", e.target.value)}
                required
              >
                <option value="/products">Product Page</option>
                {productUrlOptions.map((opt) => (
                  <option key={opt.productId} value={opt.href}>
                    {opt.label}
                  </option>
                ))}
                {resolveDropdownHref(draft.ctaHref) !== "/products" &&
                  !productUrlOptions.some((opt) => opt.href === resolveDropdownHref(draft.ctaHref)) && (
                    <option value={resolveDropdownHref(draft.ctaHref)} disabled>
                      Unavailable / Deleted Product ({draft.ctaHref})
                    </option>
                  )}
              </select>
            </div>
          </div>

          <div className="md-color-pair" style={{ marginTop: 14 }}>
            <div className="md-field">
              <label htmlFor="cta-text-color" className="md-label">Button Text Colour</label>
              <div className="md-color-row">
                <input
                  type="color"
                  aria-label="Button Text Colour Picker"
                  value={HEX_COLOR_REGEX.test(draft.ctaTextColor) ? draft.ctaTextColor : "#ffffff"}
                  onChange={(e) => updateField("ctaTextColor", e.target.value)}
                  className="md-color-picker"
                />
                <input
                  id="cta-text-color"
                  className="md-input md-hex"
                  value={draft.ctaTextColor}
                  onChange={(e) => updateField("ctaTextColor", normalizeHexInput(e.target.value))}
                  placeholder="#ffffff"
                />
              </div>
            </div>

            <div className="md-field">
              <label htmlFor="cta-bg-color" className="md-label">Button Background Colour</label>
              <div className="md-color-row">
                <input
                  type="color"
                  aria-label="Button Background Colour Picker"
                  value={HEX_COLOR_REGEX.test(draft.ctaBgColor) ? draft.ctaBgColor : "#d40027"}
                  onChange={(e) => updateField("ctaBgColor", e.target.value)}
                  className="md-color-picker"
                />
                <input
                  id="cta-bg-color"
                  className="md-input md-hex"
                  value={draft.ctaBgColor}
                  onChange={(e) => updateField("ctaBgColor", normalizeHexInput(e.target.value))}
                  placeholder="#d40027"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Four Lines of Text */}
        <div className="md-card md-span-2">
          <h2 className="md-card-title">Hero Banner Text Lines (4 Independent Lines)</h2>
          <p className="md-help">
            Leave any line empty to hide it on the homepage. Font family, size, weight, and alignment remain locked to the storefront design.
          </p>

          <div className="md-lines-grid">
            {lineFields.map((lf) => {
              const textVal = draft[lf.textKey]
              const colorVal = draft[lf.colorKey]
              return (
                <div key={lf.textKey} className="md-line-box">
                  <div className="md-field">
                    <label htmlFor={lf.textKey} className="md-label">{lf.label}</label>
                    <input
                      id={lf.textKey}
                      className="md-input"
                      value={textVal}
                      onChange={(e) => updateField(lf.textKey, e.target.value)}
                      placeholder={lf.hint}
                      maxLength={lf.textKey === "line4Text" ? 240 : 150}
                    />
                  </div>
                  <div className="md-field" style={{ marginTop: 10 }}>
                    <label htmlFor={lf.colorKey} className="md-label">Text Colour (HEX)</label>
                    <div className="md-color-row">
                      <input
                        type="color"
                        aria-label={`${lf.label} Colour Picker`}
                        value={HEX_COLOR_REGEX.test(colorVal) ? colorVal : "#211c1d"}
                        onChange={(e) => updateField(lf.colorKey, e.target.value)}
                        className="md-color-picker"
                      />
                      <input
                        id={lf.colorKey}
                        className="md-input md-hex"
                        value={colorVal}
                        onChange={(e) => updateField(lf.colorKey, normalizeHexInput(e.target.value))}
                        placeholder="#211c1d"
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </form>

      <style jsx>{sharedStyles}</style>
    </div>
  )
}

const sharedStyles = `
  .md-page {
    width: 100%;
    max-width: 1200px;
    padding: 20px 16px 48px;
    box-sizing: border-box;
  }
  .md-header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-end;
    gap: 16px;
    margin-bottom: 20px;
  }
  .md-eyebrow {
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #d40027;
  }
  .md-title {
    font-size: 24px;
    font-weight: 900;
    color: #111827;
    margin: 4px 0 6px;
  }
  .md-sub {
    font-size: 14px;
    color: #6b7280;
    margin: 0;
    max-width: 640px;
  }
  .md-top-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .md-btn-primary,
  .md-btn-secondary,
  .md-btn-dark {
    min-height: 40px;
    padding: 9px 16px;
    border-radius: 8px;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
    border: none;
  }
  .md-btn-primary {
    background: #d40027;
    color: #ffffff;
  }
  .md-btn-primary:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .md-btn-secondary {
    background: #ffffff;
    color: #111827;
    border: 1px solid #d1d5db;
  }
  .md-btn-secondary:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .md-btn-dark {
    background: #17191c;
    color: #ffffff;
  }
  .md-alert {
    padding: 12px 16px;
    border-radius: 10px;
    font-size: 13.5px;
    font-weight: 600;
    margin-bottom: 16px;
  }
  .md-alert-warn {
    background: #fffbeb;
    border: 1px solid #fde68a;
    color: #92400e;
  }
  .md-alert-success {
    background: #ecfdf5;
    border: 1px solid #a7f3d0;
    color: #065f46;
  }
  .md-alert-error {
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #b91c1c;
  }
  .md-card {
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 14px;
    padding: 20px;
    min-width: 0;
  }
  .md-card-title {
    font-size: 16px;
    font-weight: 800;
    color: #111827;
    margin: 0 0 8px;
  }
  .md-help {
    font-size: 13px;
    color: #6b7280;
    margin: 0 0 16px;
    line-height: 1.5;
  }
  .md-empty {
    padding: 48px 24px;
    text-align: center;
  }
  .md-empty-title {
    font-size: 17px;
    font-weight: 800;
    color: #111827;
    margin-bottom: 6px;
  }
  .md-empty-sub {
    font-size: 13.5px;
    color: #6b7280;
    max-width: 440px;
    margin: 0 auto 18px;
    line-height: 1.5;
  }
  .md-table-thumb-wrap {
    width: 88px;
    height: 46px;
    border-radius: 6px;
    overflow: hidden;
    border: 1px solid #e5e7eb;
    background: #f3f4f6;
  }
  .md-table-thumb {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    border-radius: 6px;
  }
  .md-table-lines {
    display: flex;
    flex-direction: column;
    gap: 2px;
    max-width: 280px;
  }
  .md-table-line {
    font-size: 12.5px;
    color: #374151;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .md-cta-pill {
    display: inline-block;
    padding: 4px 12px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 700;
    white-space: nowrap;
  }
  .md-status {
    display: inline-flex;
    align-items: center;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 700;
    white-space: nowrap;
  }
  .md-status.is-active {
    background: #ecfdf5;
    color: #065f46;
    border: 1px solid #a7f3d0;
  }
  .md-status.is-inactive {
    background: #f3f4f6;
    color: #4b5563;
    border: 1px solid #d1d5db;
  }
  .md-row-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 6px;
  }
  .md-action-btn {
    padding: 6px 11px;
    border-radius: 6px;
    font-size: 12.5px;
    font-weight: 700;
    border: 1px solid #d1d5db;
    background: #ffffff;
    color: #1f2937;
    cursor: pointer;
  }
  .md-action-btn:hover:not(:disabled) {
    background: #f9fafb;
  }
  .md-action-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .md-action-btn.is-danger {
    color: #b91c1c;
    border-color: #fecaca;
    background: #fef2f2;
  }
  .md-pagination {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 14px 20px;
    border-top: 1px solid #e5e7eb;
  }
  .md-page-info {
    font-size: 13px;
    color: #6b7280;
    font-weight: 600;
  }
  .md-modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(17, 24, 39, 0.55);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    z-index: 80;
  }
  .md-modal {
    width: 100%;
    max-width: 420px;
    background: #ffffff;
    border-radius: 14px;
    padding: 22px;
    box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2);
  }
  .md-checkbox-row {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    font-size: 13.5px;
    font-weight: 700;
    color: #111827;
    cursor: pointer;
  }
  .md-preview-bar {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-bottom: 14px;
  }
  .md-mode-tabs {
    display: inline-flex;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    overflow: hidden;
  }
  .md-mode-tab {
    padding: 7px 14px;
    font-size: 13px;
    font-weight: 700;
    border: none;
    background: #ffffff;
    color: #374151;
    cursor: pointer;
  }
  .md-mode-tab.active {
    background: #17191c;
    color: #ffffff;
  }
  .md-preview-frame {
    width: 100%;
    overflow: hidden;
  }
  .md-preview-frame.is-mobile {
    max-width: 375px;
    margin: 0 auto;
    border: 8px solid #17191c;
    border-radius: 20px;
  }
  .md-editor-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
  }
  .md-img-box {
    width: 100%;
    aspect-ratio: 16 / 6;
    background: #f9fafb;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .md-img-thumb {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .md-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }
  .md-label {
    font-size: 12.5px;
    font-weight: 700;
    color: #374151;
  }
  .md-input {
    width: 100%;
    height: 40px;
    padding: 8px 12px;
    border-radius: 8px;
    border: 1px solid #d1d5db;
    font-size: 14px;
    color: #111827;
    background: #ffffff;
    box-sizing: border-box;
  }
  .md-input:focus {
    outline: none;
    border-color: #d40027;
  }
  .md-color-pair,
  .md-lines-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }
  .md-line-box {
    padding: 14px;
    border-radius: 10px;
    background: #f9fafb;
    border: 1px solid #e5e7eb;
  }
  .md-color-row {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .md-color-picker {
    width: 44px;
    height: 40px;
    padding: 2px;
    border-radius: 8px;
    border: 1px solid #d1d5db;
    background: #ffffff;
    cursor: pointer;
    flex-shrink: 0;
  }
  .md-hex {
    font-family: monospace;
  }
  @media (min-width: 768px) {
    .md-page {
      padding: 28px 32px 60px;
    }
    .md-editor-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .md-span-2 {
      grid-column: 1 / -1;
    }
    .md-color-pair,
    .md-lines-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
`
