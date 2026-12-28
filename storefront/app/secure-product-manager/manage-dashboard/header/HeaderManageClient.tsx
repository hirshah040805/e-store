"use client"

import { useState, useRef } from "react"
import Link from "next/link"
import type { HeaderConfigData, HeaderMediaFit, HeaderMediaType } from "@/lib/db/header-config"
import HeaderCropModal, { type CropConfirmResult } from "./HeaderCropModal"
import { usePmNotification } from "../../PmPopupNotification"

const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"])
const ALLOWED_VIDEO_MIMES = new Set(["video/mp4", "video/quicktime", "video/webm"])
const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const MAX_VIDEO_BYTES = 100 * 1024 * 1024

function detectMediaType(file: File): HeaderMediaType | null {
  const mime = file.type.toLowerCase()
  const ext = file.name.split(".").pop()?.toLowerCase() || ""
  if (ALLOWED_VIDEO_MIMES.has(mime) || ["mp4", "mov", "webm"].includes(ext)) {
    return "video"
  }
  if (mime === "image/gif" || ext === "gif") {
    return "gif"
  }
  if (ALLOWED_IMAGE_MIMES.has(mime) || ["jpg", "jpeg", "png", "webp"].includes(ext)) {
    return "image"
  }
  return null
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(n * 100) / 100))
}

function HeaderPreviewBar({
  mediaType,
  mediaUrl,
  mediaPosX,
  mediaPosY,
  mediaZoom,
  mediaFit,
  textColor,
  mobile = false,
  onDragPosition,
}: {
  mediaType: HeaderMediaType
  mediaUrl: string
  mediaPosX: number
  mediaPosY: number
  mediaZoom: number
  mediaFit: HeaderMediaFit
  textColor: string
  mobile?: boolean
  onDragPosition?: (nextX: number, nextY: number) => void
}) {
  const [mediaError, setMediaError] = useState(false)
  const [dragging, setDragging] = useState(false)
  const dragStartRef = useRef<{ x: number; y: number; posX: number; posY: number; w: number; h: number } | null>(null)
  const hasMedia = mediaType !== "none" && Boolean(mediaUrl) && !mediaError

  const mediaStyle: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    objectFit: mediaFit,
    objectPosition: `${mediaPosX}% ${mediaPosY}%`,
    transform: mediaZoom !== 1 ? `scale(${mediaZoom})` : undefined,
    transformOrigin: `${mediaPosX}% ${mediaPosY}%`,
    zIndex: 0,
    pointerEvents: "none",
    userSelect: "none",
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hasMedia || !onDragPosition) return
    const rect = e.currentTarget.getBoundingClientRect()
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      posX: mediaPosX,
      posY: mediaPosY,
      w: Math.max(rect.width, 1),
      h: Math.max(rect.height, 1),
    }
    setDragging(true)
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current || !onDragPosition) return
    const start = dragStartRef.current
    const dx = ((e.clientX - start.x) / start.w) * 100
    const dy = ((e.clientY - start.y) / start.h) * 100
    // Dragging image right/down moves the focal point left/up for natural panning
    onDragPosition(clamp(start.posX - dx, 0, 100), clamp(start.posY - dy, 0, 100))
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return
    setDragging(false)
    dragStartRef.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        position: "relative",
        width: mobile ? 375 : "100%",
        maxWidth: "100%",
        height: mobile ? 64 : 76,
        background: "#e11024",
        color: textColor,
        borderRadius: 10,
        overflow: "hidden",
        border: "1px solid rgba(0,0,0,0.12)",
        boxShadow: "0 2px 10px rgba(0,0,0,0.08)",
        cursor: hasMedia && onDragPosition ? (dragging ? "grabbing" : "grab") : "default",
        touchAction: hasMedia ? "none" : "auto",
        userSelect: "none",
      }}
    >
      {hasMedia && mediaType === "video" && (
        <video
          key={mediaUrl}
          src={mediaUrl}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          onError={() => setMediaError(true)}
          style={mediaStyle}
        />
      )}
      {hasMedia && (mediaType === "image" || mediaType === "gif") && (
        <img
          key={mediaUrl}
          src={mediaUrl}
          alt="Header background preview"
          draggable={false}
          onError={() => setMediaError(true)}
          style={mediaStyle}
        />
      )}

      <div
        style={{
          position: "relative",
          zIndex: 1,
          height: "100%",
          padding: mobile ? "0 14px" : "0 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          pointerEvents: "none",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: mobile ? 10 : 22 }}>
          <img
            src="https://res.cloudinary.com/kqy4zinu/image/upload/v1798436423/claspo/brand/claspo-latest-logo-white_288f4bc9.png"
            alt="CLASPO"
            style={{
              height: mobile ? 20 : 26,
              width: "auto",
              objectFit: "contain",
              display: "block",
            }}
          />
          {!mobile && (
            <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 13.5, fontWeight: 600 }}>
              <span
                style={{
                  border: `1.5px solid ${textColor}`,
                  borderRadius: 999,
                  padding: "4px 12px",
                  fontSize: 12.5,
                  fontWeight: 700,
                }}
              >
                Shop ▾
              </span>
              <span>All Products</span>
              <span>Buying Guide</span>
              <span>Blog</span>
            </div>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: mobile ? 12 : 16, fontSize: 13, fontWeight: 600 }}>
          {!mobile && (
            <>
              <span>Track Order</span>
              <span>Account</span>
            </>
          )}
          <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "center" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
          </span>
          <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "center" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <path d="M16 10a4 4 0 01-8 0" />
            </svg>
          </span>
        </div>
      </div>
    </div>
  )
}

export default function HeaderManageClient({
  initialConfig,
}: {
  initialConfig: HeaderConfigData
}) {
  const [mediaType, setMediaType] = useState<HeaderMediaType>(initialConfig.mediaType)
  const [mediaUrl, setMediaUrl] = useState<string>(initialConfig.mediaUrl)
  const [mediaPublicId, setMediaPublicId] = useState<string>(initialConfig.mediaPublicId)
  const [mediaPosX, setMediaPosX] = useState<number>(initialConfig.mediaPosX ?? 50)
  const [mediaPosY, setMediaPosY] = useState<number>(initialConfig.mediaPosY ?? 50)
  const [mediaZoom, setMediaZoom] = useState<number>(initialConfig.mediaZoom ?? 1)
  const [mediaFit, setMediaFit] = useState<HeaderMediaFit>(initialConfig.mediaFit ?? "cover")
  const [textColor, setTextColor] = useState<string>(initialConfig.textColor || "#ffffff")
  const [hexInput, setHexInput] = useState<string>(initialConfig.textColor || "#ffffff")

  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop")
  const [pendingCrop, setPendingCrop] = useState<{ file: File; mediaType: "image" | "gif" } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const pmNotify = usePmNotification()
  const [saving, setSaving] = useState(false)
  const setStatusMsg = (msg: { type: "success" | "error"; text: string } | null) => {
    if (!msg) return
    if (msg.type === "success") pmNotify.success(msg.text)
    else pmNotify.error(msg.text)
  }
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const handleColorPickerChange = (val: string) => {
    setTextColor(val)
    setHexInput(val)
  }

  const handleHexChange = (val: string) => {
    setHexInput(val)
    if (/^#[0-9a-fA-F]{6}$/.test(val)) {
      setTextColor(val)
    }
  }

  const handleResetCrop = () => {
    setMediaPosX(50)
    setMediaPosY(50)
    setMediaZoom(1)
    setMediaFit("cover")
  }

  const uploadMediaToCloudinary = (
    file: File,
    detected: HeaderMediaType,
    crop?: { x: number; y: number; width: number; height: number }
  ) => {
    setUploading(true)
    setUploadProgress(0)

    const formData = new FormData()
    formData.append("file", file)
    formData.append("productId", "header-banner")
    formData.append("resourceType", detected === "video" ? "video" : "image")
    if (crop) {
      formData.append("cropX", String(crop.x))
      formData.append("cropY", String(crop.y))
      formData.append("cropWidth", String(crop.width))
      formData.append("cropHeight", String(crop.height))
    }

    const xhr = new XMLHttpRequest()
    xhr.open("POST", "/api/product-manager/upload")

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        setUploadProgress(Math.round((ev.loaded / ev.total) * 100))
      }
    }

    xhr.onload = () => {
      setUploading(false)
      try {
        const res = JSON.parse(xhr.responseText || "{}")
        if (xhr.status >= 200 && xhr.status < 300 && res.media?.url) {
          const nextUrl = res.media.url as string
          const nextPid = (res.media.publicId as string) || ""
          setMediaType(detected)
          setMediaUrl(nextUrl)
          setMediaPublicId(nextPid)
          handleResetCrop()
          void persistConfig(
            {
              mediaType: detected,
              mediaUrl: nextUrl,
              mediaPublicId: nextPid,
              mediaPosX: 50,
              mediaPosY: 50,
              mediaZoom: 1,
              mediaFit: "cover",
              textColor,
            },
            res.deduplicated
              ? "Reused existing identical Cloudinary media and saved header configuration."
              : "Cropped media uploaded to Cloudinary and saved to header."
          )
        } else {
          setStatusMsg({
            type: "error",
            text: res.error || "Upload failed. Existing header background was not changed.",
          })
        }
      } catch {
        setStatusMsg({ type: "error", text: "Invalid server response during upload." })
      }
    }

    xhr.onerror = () => {
      setUploading(false)
      setStatusMsg({ type: "error", text: "Network error while uploading media." })
    }

    xhr.send(formData)
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return

    setStatusMsg(null)
    const detected = detectMediaType(file)
    if (!detected) {
      setStatusMsg({
        type: "error",
        text: "Unsupported file format. Allowed: JPG, PNG, WebP, GIF, MP4, MOV, WebM.",
      })
      return
    }

    const maxBytes = detected === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES
    if (file.size > maxBytes) {
      setStatusMsg({
        type: "error",
        text:
          detected === "video"
            ? "Video file size must be 100 MB or less."
            : "Image/GIF file size must be 10 MB or less.",
      })
      return
    }

    // For images & animated GIFs, open the crop popup immediately before any upload
    if (detected === "image" || detected === "gif") {
      setPendingCrop({ file, mediaType: detected })
      return
    }

    uploadMediaToCloudinary(file, detected)
  }

  const handleCropConfirm = (result: CropConfirmResult) => {
    setPendingCrop(null)
    uploadMediaToCloudinary(result.file, result.mediaType, result.crop)
  }

  const persistConfig = async (
    payload: {
      mediaType: HeaderMediaType
      mediaUrl: string
      mediaPublicId: string
      mediaPosX: number
      mediaPosY: number
      mediaZoom: number
      mediaFit: HeaderMediaFit
      textColor: string
    },
    successText: string
  ) => {
    setSaving(true)
    setStatusMsg(null)
    try {
      const res = await fetch("/api/product-manager/manage-dashboard/header", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) {
        setStatusMsg({ type: "error", text: data.error || "Failed to save header settings." })
        return
      }
      setMediaType(data.config.mediaType)
      setMediaUrl(data.config.mediaUrl)
      setMediaPublicId(data.config.mediaPublicId)
      setMediaPosX(data.config.mediaPosX)
      setMediaPosY(data.config.mediaPosY)
      setMediaZoom(data.config.mediaZoom)
      setMediaFit(data.config.mediaFit)
      setTextColor(data.config.textColor)
      setHexInput(data.config.textColor)
      setStatusMsg({ type: "success", text: successText })
    } catch {
      setStatusMsg({ type: "error", text: "Network error while saving header settings." })
    } finally {
      setSaving(false)
    }
  }

  const handleSave = () => {
    if (!/^#[0-9a-fA-F]{6}$/.test(textColor)) {
      setStatusMsg({ type: "error", text: "Header Text Colour must be a valid 6-digit hex code (e.g. #ffffff)." })
      return
    }
    void persistConfig(
      { mediaType, mediaUrl, mediaPublicId, mediaPosX, mediaPosY, mediaZoom, mediaFit, textColor },
      "Header customization saved and published."
    )
  }

  const handleRemoveMedia = () => {
    void persistConfig(
      {
        mediaType: "none",
        mediaUrl: "",
        mediaPublicId: "",
        mediaPosX: 50,
        mediaPosY: 50,
        mediaZoom: 1,
        mediaFit: "cover",
        textColor,
      },
      "Header background media removed."
    )
  }

  const handleResetDefault = async () => {
    setSaving(true)
    setStatusMsg(null)
    try {
      const res = await fetch("/api/product-manager/manage-dashboard/header", {
        method: "DELETE",
      })
      const data = await res.json()
      if (!res.ok) {
        setStatusMsg({ type: "error", text: data.error || "Failed to reset header." })
        return
      }
      setMediaType(data.config.mediaType)
      setMediaUrl(data.config.mediaUrl)
      setMediaPublicId(data.config.mediaPublicId)
      setMediaPosX(data.config.mediaPosX)
      setMediaPosY(data.config.mediaPosY)
      setMediaZoom(data.config.mediaZoom)
      setMediaFit(data.config.mediaFit)
      setTextColor(data.config.textColor)
      setHexInput(data.config.textColor)
      setStatusMsg({ type: "success", text: "Header reset to default CLASPO theme." })
    } catch {
      setStatusMsg({ type: "error", text: "Network error while resetting header." })
    } finally {
      setSaving(false)
    }
  }

  const hasActiveMedia = mediaType !== "none" && Boolean(mediaUrl)

  return (
    <div style={{ width: "100%", maxWidth: 1120, padding: "24px 20px 56px", boxSizing: "border-box" }}>
      <div style={{ marginBottom: 20 }}>
        <Link
          href="/secure-product-manager/manage-dashboard"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 13.5,
            fontWeight: 700,
            color: "#374151",
            textDecoration: "none",
            marginBottom: 10,
          }}
        >
          ← Back to Manage Dashboard
        </Link>
        <div
          style={{
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: "0.08em",
            color: "#d40027",
            textTransform: "uppercase",
          }}
        >
          HEADER CUSTOMIZATION
        </div>
        <h1 style={{ fontSize: 24, fontWeight: 900, color: "#111827", margin: "4px 0 6px" }}>
          Storefront Header Bar
        </h1>
        <p style={{ fontSize: 13.5, color: "#6b7280", margin: 0, maxWidth: 680 }}>
          Upload a seasonal image, animated GIF, or video background for the header bar, adjust its crop and position, and set a global Header Text Colour.
        </p>
      </div>

      {/* Live Preview */}
      <div
        style={{
          background: "#ffffff",
          border: "1px solid #e5e7eb",
          borderRadius: 14,
          padding: 20,
          marginBottom: 20,
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 800, color: "#111827", margin: 0 }}>
              Live Preview
            </h2>
            <span style={{ fontSize: 12.5, color: "#6b7280" }}>
              {hasActiveMedia
                ? `Active media: ${mediaType.toUpperCase()} • Drag the preview bar to reposition (${Math.round(mediaPosX)}%, ${Math.round(mediaPosY)}%, ${mediaZoom.toFixed(2)}x)`
                : "Default CLASPO red background"}
            </span>
          </div>
          <div style={{ display: "inline-flex", gap: 6, background: "#f3f4f6", padding: 4, borderRadius: 8 }}>
            <button
              type="button"
              onClick={() => setPreviewMode("desktop")}
              style={{
                padding: "6px 12px",
                borderRadius: 6,
                border: "none",
                cursor: "pointer",
                fontSize: 12.5,
                fontWeight: 700,
                background: previewMode === "desktop" ? "#111827" : "transparent",
                color: previewMode === "desktop" ? "#ffffff" : "#4b5563",
              }}
            >
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode("mobile")}
              style={{
                padding: "6px 12px",
                borderRadius: 6,
                border: "none",
                cursor: "pointer",
                fontSize: 12.5,
                fontWeight: 700,
                background: previewMode === "mobile" ? "#111827" : "transparent",
                color: previewMode === "mobile" ? "#ffffff" : "#4b5563",
              }}
            >
              Mobile (375px)
            </button>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: previewMode === "mobile" ? "center" : "stretch" }}>
          <HeaderPreviewBar
            mediaType={mediaType}
            mediaUrl={mediaUrl}
            mediaPosX={mediaPosX}
            mediaPosY={mediaPosY}
            mediaZoom={mediaZoom}
            mediaFit={mediaFit}
            textColor={textColor}
            mobile={previewMode === "mobile"}
            onDragPosition={(x, y) => {
              setMediaPosX(x)
              setMediaPosY(y)
            }}
          />
        </div>
      </div>

      {/* Crop & Position Editor */}
      {hasActiveMedia && (
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: 14,
            padding: 20,
            marginBottom: 20,
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              marginBottom: 14,
            }}
          >
            <div>
              <h2 style={{ fontSize: 16, fontWeight: 800, color: "#111827", margin: 0 }}>
                Crop & Position
              </h2>
              <span style={{ fontSize: 12.5, color: "#6b7280" }}>
                Preserves original Cloudinary file & GIF animation; adjusts display framing only.
              </span>
            </div>
            <button
              type="button"
              onClick={handleResetCrop}
              disabled={saving}
              style={{
                padding: "7px 14px",
                borderRadius: 8,
                border: "1px solid #d1d5db",
                background: "#ffffff",
                color: "#374151",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Reset Crop
            </button>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))",
              gap: 16,
            }}
          >
            {/* Display Mode */}
            <div>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#374151", marginBottom: 8 }}>
                Display Mode
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                {(["cover", "contain"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setMediaFit(mode)}
                    style={{
                      flex: 1,
                      padding: "8px 10px",
                      borderRadius: 8,
                      border: mediaFit === mode ? "1.5px solid #d40027" : "1px solid #d1d5db",
                      background: mediaFit === mode ? "#fff4f5" : "#ffffff",
                      color: mediaFit === mode ? "#d40027" : "#374151",
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: "pointer",
                      textTransform: "capitalize",
                    }}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {/* Zoom */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 700, color: "#374151", marginBottom: 6 }}>
                <span>Zoom</span>
                <span>{mediaZoom.toFixed(2)}x</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => setMediaZoom((z) => clamp(z - 0.1, 1, 3))}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 6,
                    border: "1px solid #d1d5db",
                    background: "#f9fafb",
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  −
                </button>
                <input
                  type="range"
                  aria-label="Zoom level"
                  min={1}
                  max={3}
                  step={0.05}
                  value={mediaZoom}
                  onChange={(e) => setMediaZoom(parseFloat(e.target.value))}
                  style={{ flex: 1, accentColor: "#d40027" }}
                />
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => setMediaZoom((z) => clamp(z + 0.1, 1, 3))}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 6,
                    border: "1px solid #d1d5db",
                    background: "#f9fafb",
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  +
                </button>
              </div>
            </div>

            {/* Horizontal Position */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 700, color: "#374151", marginBottom: 6 }}>
                <span>Horizontal Position</span>
                <span>{Math.round(mediaPosX)}%</span>
              </div>
              <input
                type="range"
                aria-label="Horizontal position"
                min={0}
                max={100}
                step={1}
                value={mediaPosX}
                onChange={(e) => setMediaPosX(parseFloat(e.target.value))}
                style={{ width: "100%", accentColor: "#d40027" }}
              />
            </div>

            {/* Vertical Position */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 700, color: "#374151", marginBottom: 6 }}>
                <span>Vertical Position</span>
                <span>{Math.round(mediaPosY)}%</span>
              </div>
              <input
                type="range"
                aria-label="Vertical position"
                min={0}
                max={100}
                step={1}
                value={mediaPosY}
                onChange={(e) => setMediaPosY(parseFloat(e.target.value))}
                style={{ width: "100%", accentColor: "#d40027" }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Controls Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))",
          gap: 18,
          marginBottom: 22,
        }}
      >
        {/* Background Media Upload */}
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: 14,
            padding: 20,
          }}
        >
          <h2 style={{ fontSize: 16, fontWeight: 800, color: "#111827", margin: "0 0 6px" }}>
            Header Background Media
          </h2>
          <p style={{ fontSize: 13, color: "#6b7280", margin: "0 0 14px", lineHeight: 1.5 }}>
            Supports static images (JPG, PNG, WebP up to 10 MB), animated GIFs (up to 10 MB), and videos (MP4, MOV, WebM up to 100 MB).
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm"
            onChange={handleFileSelect}
            style={{ display: "none" }}
          />

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button
              type="button"
              disabled={uploading || saving}
              onClick={() => fileInputRef.current?.click()}
              style={{
                padding: "10px 16px",
                borderRadius: 8,
                border: "none",
                background: "#111827",
                color: "#ffffff",
                fontSize: 13.5,
                fontWeight: 700,
                cursor: uploading || saving ? "not-allowed" : "pointer",
                opacity: uploading || saving ? 0.65 : 1,
              }}
            >
              {uploading
                ? `Uploading (${uploadProgress}%)...`
                : mediaUrl
                  ? "Replace Media"
                  : "Upload Image / GIF / Video"}
            </button>

            {hasActiveMedia && (
              <button
                type="button"
                disabled={uploading || saving}
                onClick={handleRemoveMedia}
                style={{
                  padding: "10px 14px",
                  borderRadius: 8,
                  border: "1px solid #fecaca",
                  background: "#fef2f2",
                  color: "#b91c1c",
                  fontSize: 13.5,
                  fontWeight: 700,
                  cursor: uploading || saving ? "not-allowed" : "pointer",
                }}
              >
                Remove Background Media
              </button>
            )}
          </div>

          {uploading && (
            <div style={{ marginTop: 12 }}>
              <div
                style={{
                  height: 6,
                  width: "100%",
                  background: "#e5e7eb",
                  borderRadius: 999,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: `${uploadProgress}%`,
                    background: "#d40027",
                    transition: "width 0.15s ease",
                  }}
                />
              </div>
            </div>
          )}

          {mediaUrl && (
            <div
              style={{
                marginTop: 14,
                padding: "10px 12px",
                borderRadius: 8,
                background: "#f9fafb",
                border: "1px solid #e5e7eb",
                fontSize: 12,
                color: "#4b5563",
                wordBreak: "break-all",
              }}
            >
              <strong>Current ({mediaType.toUpperCase()}):</strong> {mediaUrl}
            </div>
          )}
        </div>

        {/* Global Header Text Colour */}
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: 14,
            padding: 20,
          }}
        >
          <h2 style={{ fontSize: 16, fontWeight: 800, color: "#111827", margin: "0 0 6px" }}>
            Header Text Colour
          </h2>
          <p style={{ fontSize: 13, color: "#6b7280", margin: "0 0 16px", lineHeight: 1.5 }}>
            Applies consistently to all navigation links, buttons, and icons inside the header bar.
          </p>

          <label
            htmlFor="header-text-color-hex"
            style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#374151", marginBottom: 8 }}
          >
            Header Text Colour
          </label>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <input
              type="color"
              aria-label="Header Text Colour"
              value={textColor}
              onChange={(e) => handleColorPickerChange(e.target.value)}
              style={{
                width: 48,
                height: 40,
                padding: 2,
                border: "1px solid #d1d5db",
                borderRadius: 8,
                background: "#ffffff",
                cursor: "pointer",
              }}
            />
            <input
              id="header-text-color-hex"
              type="text"
              value={hexInput}
              onChange={(e) => handleHexChange(e.target.value)}
              placeholder="#ffffff"
              maxLength={7}
              style={{
                width: 120,
                height: 40,
                padding: "0 12px",
                border: "1px solid #d1d5db",
                borderRadius: 8,
                fontSize: 14,
                fontFamily: "monospace",
                color: "#111827",
              }}
            />
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
        <button
          type="button"
          disabled={saving || uploading}
          onClick={handleSave}
          style={{
            padding: "11px 22px",
            borderRadius: 8,
            border: "none",
            background: "#d40027",
            color: "#ffffff",
            fontSize: 14,
            fontWeight: 700,
            cursor: saving || uploading ? "not-allowed" : "pointer",
            opacity: saving || uploading ? 0.65 : 1,
          }}
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>

        <button
          type="button"
          disabled={saving || uploading}
          onClick={handleResetDefault}
          style={{
            padding: "11px 18px",
            borderRadius: 8,
            border: "1px solid #d1d5db",
            background: "#ffffff",
            color: "#374151",
            fontSize: 14,
            fontWeight: 700,
            cursor: saving || uploading ? "not-allowed" : "pointer",
          }}
        >
          Reset to Default
        </button>
      </div>

      {pendingCrop && (
        <HeaderCropModal
          file={pendingCrop.file}
          mediaType={pendingCrop.mediaType}
          onCancel={() => setPendingCrop(null)}
          onConfirm={handleCropConfirm}
        />
      )}
    </div>
  )
}
