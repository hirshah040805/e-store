"use client"

import { useEffect, useRef, useState } from "react"
import type { MediaCropRect } from "@/lib/cloudinary"

interface CropBoxPct {
  x: number
  y: number
  w: number
  h: number
}

type HandleId = "move" | "nw" | "ne" | "sw" | "se" | "n" | "s" | "w" | "e"

export interface CropConfirmResult {
  file: File
  mediaType: "image" | "gif"
  crop?: MediaCropRect
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

function defaultCropForAspect(imgW: number, imgH: number): CropBoxPct {
  const targetAspect = 16 / 2.2
  const imgAspect = imgW / Math.max(1, imgH)
  if (imgAspect >= targetAspect) {
    return { x: 5, y: 10, w: 90, h: 80 }
  }
  const hPct = clamp((imgAspect / targetAspect) * 90, 18, 70)
  return { x: 5, y: clamp((100 - hPct) / 2, 5, 80), w: 90, h: hPct }
}

export default function HeaderCropModal({
  file,
  mediaType,
  onCancel,
  onConfirm,
}: {
  file: File
  mediaType: "image" | "gif"
  onCancel: () => void
  onConfirm: (result: CropConfirmResult) => void
}) {
  const [objectUrl, setObjectUrl] = useState<string>("")
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 1200, h: 400 })
  const [zoom, setZoom] = useState<number>(1)
  const [rotation, setRotation] = useState<number>(0)
  const [crop, setCrop] = useState<CropBoxPct>({ x: 5, y: 20, w: 90, h: 60 })
  const [processing, setProcessing] = useState(false)
  const [errMsg, setErrMsg] = useState("")

  const imgBoxRef = useRef<HTMLDivElement | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const dragRef = useRef<{
    handle: HandleId
    startX: number
    startY: number
    startCrop: CropBoxPct
    boxW: number
    boxH: number
  } | null>(null)

  useEffect(() => {
    const url = URL.createObjectURL(file)
    setObjectUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const effectiveDims =
    rotation % 180 === 0 ? naturalSize : { w: naturalSize.h, h: naturalSize.w }

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const nw = e.currentTarget.naturalWidth || 1200
    const nh = e.currentTarget.naturalHeight || 400
    setNaturalSize({ w: nw, h: nh })
    setCrop(defaultCropForAspect(nw, nh))
  }

  const handleReset = () => {
    setZoom(1)
    setRotation(0)
    setCrop(defaultCropForAspect(naturalSize.w, naturalSize.h))
    setErrMsg("")
  }

  const handleSnapHeaderRatio = () => {
    const imgAspect = effectiveDims.w / Math.max(1, effectiveDims.h)
    const headerAspect = 1400 / 76
    const desiredHPct = clamp((crop.w * imgAspect) / headerAspect, 14, 100 - crop.y)
    setCrop((c) => ({ ...c, h: desiredHPct, y: clamp(c.y, 0, 100 - desiredHPct) }))
  }

  const startDrag = (handle: HandleId, e: React.PointerEvent<HTMLElement>) => {
    e.stopPropagation()
    e.preventDefault()
    const box = imgBoxRef.current?.getBoundingClientRect()
    if (!box) return
    dragRef.current = {
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: { ...crop },
      boxW: Math.max(box.width, 1),
      boxH: Math.max(box.height, 1),
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current
    if (!d) return
    const dx = ((e.clientX - d.startX) / d.boxW) * 100
    const dy = ((e.clientY - d.startY) / d.boxH) * 100
    const s = d.startCrop
    const minW = 10
    const minH = 10

    let { x, y, w, h } = s
    if (d.handle === "move") {
      x = clamp(s.x + dx, 0, 100 - s.w)
      y = clamp(s.y + dy, 0, 100 - s.h)
    } else {
      if (d.handle.includes("w")) {
        const nextX = clamp(s.x + dx, 0, s.x + s.w - minW)
        w = s.w + (s.x - nextX)
        x = nextX
      }
      if (d.handle.includes("e")) {
        w = clamp(s.w + dx, minW, 100 - s.x)
      }
      if (d.handle.includes("n")) {
        const nextY = clamp(s.y + dy, 0, s.y + s.h - minH)
        h = s.h + (s.y - nextY)
        y = nextY
      }
      if (d.handle.includes("s")) {
        h = clamp(s.h + dy, minH, 100 - s.y)
      }
    }
    setCrop({ x, y, w, h })
  }

  const endDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragRef.current) return
    dragRef.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const handleSaveCrop = async () => {
    setProcessing(true)
    setErrMsg("")
    try {
      const natW = effectiveDims.w
      const natH = effectiveDims.h
      const cropX = Math.max(0, Math.round((crop.x / 100) * natW))
      const cropY = Math.max(0, Math.round((crop.y / 100) * natH))
      const cropW = Math.max(1, Math.min(natW - cropX, Math.round((crop.w / 100) * natW)))
      const cropH = Math.max(1, Math.min(natH - cropY, Math.round((crop.h / 100) * natH)))

      if (mediaType === "gif") {
        onConfirm({
          file,
          mediaType: "gif",
          crop: { x: cropX, y: cropY, width: cropW, height: cropH },
        })
        return
      }

      const img = imgRef.current
      if (!img) throw new Error("Image failed to load.")

      const rotCanvas = document.createElement("canvas")
      rotCanvas.width = natW
      rotCanvas.height = natH
      const rCtx = rotCanvas.getContext("2d")
      if (!rCtx) throw new Error("Canvas context unavailable.")

      rCtx.save()
      rCtx.translate(natW / 2, natH / 2)
      rCtx.rotate((rotation * Math.PI) / 180)
      rCtx.drawImage(img, -naturalSize.w / 2, -naturalSize.h / 2)
      rCtx.restore()

      const outCanvas = document.createElement("canvas")
      outCanvas.width = cropW
      outCanvas.height = cropH
      const oCtx = outCanvas.getContext("2d")
      if (!oCtx) throw new Error("Canvas context unavailable.")

      oCtx.drawImage(rotCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH)

      const outMime =
        file.type === "image/png"
          ? "image/png"
          : file.type === "image/webp"
            ? "image/webp"
            : "image/jpeg"

      const blob = await new Promise<Blob | null>((resolve) =>
        outCanvas.toBlob(resolve, outMime, outMime === "image/png" ? undefined : 0.94)
      )
      if (!blob) throw new Error("Failed to export cropped image.")

      const ext = outMime === "image/png" ? "png" : outMime === "image/webp" ? "webp" : "jpg"
      const baseName = file.name.replace(/\.[^.]+$/, "") || "header-banner"
      const croppedFile = new File([blob], `${baseName}-cropped.${ext}`, { type: outMime })

      onConfirm({ file: croppedFile, mediaType: "image" })
    } catch (err: any) {
      setErrMsg(err?.message || "Failed to process crop.")
      setProcessing(false)
    }
  }

  const handleStyle = (pos: React.CSSProperties): React.CSSProperties => ({
    position: "absolute",
    width: 12,
    height: 12,
    background: "#ffffff",
    border: "2px solid #d40027",
    borderRadius: 2,
    zIndex: 4,
    ...pos,
  })

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Crop Header Media"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(17, 24, 39, 0.72)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 820,
          maxHeight: "92vh",
          background: "#ffffff",
          borderRadius: 14,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 20px 50px rgba(0,0,0,0.3)",
        }}
      >
        <div
          style={{
            padding: "14px 20px",
            borderBottom: "1px solid #e5e7eb",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div>
            <h2 style={{ fontSize: 17, fontWeight: 800, color: "#111827", margin: 0 }}>
              Crop Header {mediaType === "gif" ? "GIF" : "Image"}
            </h2>
            <p style={{ fontSize: 12.5, color: "#6b7280", margin: "2px 0 0" }}>
              {mediaType === "gif"
                ? "Animated GIF frames and looping are preserved automatically when saved."
                : "Drag or resize the frame to select the visible header area."}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={processing}
            aria-label="Close crop dialog"
            style={{
              background: "transparent",
              border: "none",
              fontSize: 20,
              color: "#6b7280",
              cursor: "pointer",
              padding: "4px 8px",
            }}
          >
            ✕
          </button>
        </div>

        <div
          style={{
            flex: 1,
            minHeight: 260,
            maxHeight: "56vh",
            background: "#111827",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            overflow: "auto",
            touchAction: "none",
          }}
        >
          {objectUrl && (
            <div
              ref={imgBoxRef}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              style={{
                position: "relative",
                display: "inline-block",
                transform: `scale(${zoom})`,
                transformOrigin: "center center",
                maxWidth: "100%",
                maxHeight: "48vh",
                userSelect: "none",
              }}
            >
              <img
                ref={imgRef}
                src={objectUrl}
                alt="Crop target"
                draggable={false}
                onLoad={handleImageLoad}
                style={{
                  display: "block",
                  maxWidth: "100%",
                  maxHeight: "48vh",
                  width: "auto",
                  height: "auto",
                  transform: rotation ? `rotate(${rotation}deg)` : undefined,
                }}
              />

              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: "rgba(0, 0, 0, 0.45)",
                  clipPath: `polygon(0% 0%, 0% 100%, ${crop.x}% 100%, ${crop.x}% ${crop.y}%, ${crop.x + crop.w}% ${crop.y}%, ${crop.x + crop.w}% ${crop.y + crop.h}%, ${crop.x}% ${crop.y + crop.h}%, ${crop.x}% 100%, 100% 100%, 100% 0%)`,
                  pointerEvents: "none",
                }}
              />

              <div
                onPointerDown={(e) => startDrag("move", e)}
                style={{
                  position: "absolute",
                  left: `${crop.x}%`,
                  top: `${crop.y}%`,
                  width: `${crop.w}%`,
                  height: `${crop.h}%`,
                  border: "2px solid #ffffff",
                  boxShadow: "0 0 0 1px rgba(212, 0, 39, 0.9)",
                  cursor: "move",
                  boxSizing: "border-box",
                  zIndex: 3,
                }}
              >
                <div onPointerDown={(e) => startDrag("nw", e)} style={handleStyle({ top: -6, left: -6, cursor: "nwse-resize" })} />
                <div onPointerDown={(e) => startDrag("ne", e)} style={handleStyle({ top: -6, right: -6, cursor: "nesw-resize" })} />
                <div onPointerDown={(e) => startDrag("sw", e)} style={handleStyle({ bottom: -6, left: -6, cursor: "nesw-resize" })} />
                <div onPointerDown={(e) => startDrag("se", e)} style={handleStyle({ bottom: -6, right: -6, cursor: "nwse-resize" })} />
                <div onPointerDown={(e) => startDrag("n", e)} style={handleStyle({ top: -6, left: "50%", transform: "translateX(-50%)", cursor: "ns-resize" })} />
                <div onPointerDown={(e) => startDrag("s", e)} style={handleStyle({ bottom: -6, left: "50%", transform: "translateX(-50%)", cursor: "ns-resize" })} />
                <div onPointerDown={(e) => startDrag("w", e)} style={handleStyle({ left: -6, top: "50%", transform: "translateY(-50%)", cursor: "ew-resize" })} />
                <div onPointerDown={(e) => startDrag("e", e)} style={handleStyle({ right: -6, top: "50%", transform: "translateY(-50%)", cursor: "ew-resize" })} />
              </div>
            </div>
          )}
        </div>

        <div
          style={{
            padding: "12px 20px",
            borderTop: "1px solid #e5e7eb",
            background: "#f9fafb",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: "#374151" }}>
              Zoom ({zoom.toFixed(2)}x)
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => clamp(Math.round((z - 0.15) * 100) / 100, 1, 3))}
              style={{ width: 28, height: 28, borderRadius: 6, border: "1px solid #d1d5db", background: "#ffffff", fontWeight: 800, cursor: "pointer" }}
            >
              −
            </button>
            <input
              type="range"
              aria-label="Crop zoom"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              style={{ width: 110, accentColor: "#d40027" }}
            />
            <button
              type="button"
              onClick={() => setZoom((z) => clamp(Math.round((z + 0.15) * 100) / 100, 1, 3))}
              style={{ width: 28, height: 28, borderRadius: 6, border: "1px solid #d1d5db", background: "#ffffff", fontWeight: 800, cursor: "pointer" }}
            >
              +
            </button>

            {mediaType === "image" && (
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                style={{
                  padding: "6px 10px",
                  borderRadius: 6,
                  border: "1px solid #d1d5db",
                  background: "#ffffff",
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                ↻ Rotate 90°
              </button>
            )}

            <button
              type="button"
              onClick={handleSnapHeaderRatio}
              style={{
                padding: "6px 10px",
                borderRadius: 6,
                border: "1px solid #d1d5db",
                background: "#ffffff",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Header Ratio
            </button>

            <button
              type="button"
              onClick={handleReset}
              style={{
                padding: "6px 10px",
                borderRadius: 6,
                border: "1px solid #d1d5db",
                background: "#ffffff",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Reset Crop
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              type="button"
              onClick={onCancel}
              disabled={processing}
              style={{
                padding: "8px 16px",
                borderRadius: 8,
                border: "1px solid #d1d5db",
                background: "#ffffff",
                color: "#374151",
                fontSize: 13.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveCrop}
              disabled={processing}
              style={{
                padding: "8px 18px",
                borderRadius: 8,
                border: "none",
                background: "#d40027",
                color: "#ffffff",
                fontSize: 13.5,
                fontWeight: 700,
                cursor: processing ? "wait" : "pointer",
                opacity: processing ? 0.7 : 1,
              }}
            >
              {processing ? "Processing..." : "Save Crop"}
            </button>
          </div>
        </div>

        {errMsg && (
          <div style={{ padding: "8px 20px 12px", background: "#fef2f2", color: "#991b1b", fontSize: 12.5, fontWeight: 600 }}>
            {errMsg}
          </div>
        )}
      </div>
    </div>
  )
}
