"use client"

import { useCallback, useEffect, useState } from "react"
import { ADDRESS_TYPES, type AddressType, type CustomerAddressRecord } from "@/lib/db/addresses"
import GoogleMapsAddressPicker, { type ResolvedMapAddress } from "@/components/GoogleMapsAddressPicker"

interface AddressFormState {
  fullName: string
  phoneNumber: string
  addressLine1: string
  addressLine2: string
  city: string
  state: string
  pincode: string
  latitude: number | null
  longitude: number | null
}

const EMPTY_FORM: AddressFormState = {
  fullName: "",
  phoneNumber: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  pincode: "",
  latitude: null,
  longitude: null,
}

export default function SavedAddressesSection({
  defaultName = "",
  defaultPhone = "",
  mapsApiKey = "",
}: {
  defaultName?: string
  defaultPhone?: string
  mapsApiKey?: string
}) {
  const [delivery, setDelivery] = useState<CustomerAddressRecord[]>([])
  const [billing, setBilling] = useState<CustomerAddressRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [activeCategory, setActiveCategory] = useState<"delivery" | "billing">("delivery")
  const [editingSlot, setEditingSlot] = useState<{ isBilling: boolean; label: AddressType } | null>(null)
  const [form, setForm] = useState<AddressFormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [pincodeLoading, setPincodeLoading] = useState(false)
  const [locationConfirmed, setLocationConfirmed] = useState(false)
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const loadAddresses = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/customer/addresses")
      if (!res.ok) return
      const data = await res.json()
      setDelivery(Array.isArray(data.delivery) ? data.delivery : [])
      setBilling(Array.isArray(data.billing) ? data.billing : [])
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAddresses()
  }, [loadAddresses])

  useEffect(() => {
    if (!editingSlot) return
    const cleanPin = form.pincode.trim()
    if (!/^[1-9][0-9]{5}$/.test(cleanPin)) return

    let active = true
    const timer = setTimeout(async () => {
      setPincodeLoading(true)
      try {
        const res = await fetch(`https://api.postalpincode.in/pincode/${encodeURIComponent(cleanPin)}`)
        if (!res.ok || !active) return
        const data = await res.json()
        const postOffice = Array.isArray(data) ? data[0]?.PostOffice?.[0] : null
        if (!postOffice || !active) return
        const resolvedCity = String(postOffice.District || postOffice.Block || "").trim()
        const resolvedState = String(postOffice.State || "").trim()
        if (resolvedCity || resolvedState) {
          setForm((prev) => ({
            ...prev,
            city: resolvedCity || prev.city,
            state: resolvedState || prev.state,
          }))
        }
      } catch {
        // Non-blocking lookup
      } finally {
        if (active) setPincodeLoading(false)
      }
    }, 250)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [editingSlot, form.pincode])

  const openEditor = (isBilling: boolean, label: AddressType, existing?: CustomerAddressRecord) => {
    setFeedback(null)
    setEditingSlot({ isBilling, label })
    if (existing) {
      setForm({
        fullName: existing.fullName || defaultName,
        phoneNumber: existing.phoneNumber || defaultPhone,
        addressLine1: existing.addressLine1 || "",
        addressLine2: existing.addressLine2 || "",
        city: existing.city || "",
        state: existing.state || "",
        pincode: existing.pincode || "",
        latitude: typeof existing.latitude === "number" ? existing.latitude : null,
        longitude: typeof existing.longitude === "number" ? existing.longitude : null,
      })
      setLocationConfirmed(typeof existing.latitude === "number" && typeof existing.longitude === "number")
    } else {
      setForm({
        ...EMPTY_FORM,
        fullName: defaultName,
        phoneNumber: defaultPhone,
      })
      setLocationConfirmed(false)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingSlot) return
    setSaving(true)
    setFeedback(null)

    const existingList = editingSlot.isBilling ? billing : delivery
    const existing = existingList.find((a) => a.label.toLowerCase() === editingSlot.label.toLowerCase())

    try {
      const res = await fetch("/api/customer/addresses", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: existing?.id,
          label: editingSlot.label,
          isBilling: editingSlot.isBilling,
          ...form,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Failed to save address." })
        return
      }
      setDelivery(Array.isArray(data.delivery) ? data.delivery : [])
      setBilling(Array.isArray(data.billing) ? data.billing : [])
      setEditingSlot(null)
      setFeedback({
        type: "success",
        text: `${editingSlot.isBilling ? "Billing" : "Delivery"} ${editingSlot.label} address saved.`,
      })
    } catch {
      setFeedback({ type: "error", text: "Network error while saving address." })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (addr: CustomerAddressRecord) => {
    setFeedback(null)
    try {
      const res = await fetch(`/api/customer/addresses?id=${encodeURIComponent(addr.id)}`, {
        method: "DELETE",
      })
      const data = await res.json()
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Failed to remove address." })
        return
      }
      setDelivery(Array.isArray(data.delivery) ? data.delivery : [])
      setBilling(Array.isArray(data.billing) ? data.billing : [])
      if (editingSlot && editingSlot.isBilling === addr.isBilling && editingSlot.label === addr.label) {
        setEditingSlot(null)
      }
      setFeedback({ type: "success", text: `${addr.label} address removed.` })
    } catch {
      setFeedback({ type: "error", text: "Failed to remove address." })
    }
  }

  const currentList = activeCategory === "billing" ? billing : delivery
  const isBillingCategory = activeCategory === "billing"

  return (
    <div style={{ marginTop: 36, paddingTop: 28, borderTop: "1px solid #EAEAEA" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 16 }}>
        <div>
          <h3 style={{ fontSize: 18, fontWeight: 900, color: "#17191C", margin: 0 }}>
            Saved Addresses
          </h3>
          <p style={{ fontSize: 13.5, color: "#747474", margin: "4px 0 0" }}>
            Save separate Home, Office, and Other addresses for delivery and billing.
          </p>
        </div>

        <div style={{ display: "inline-flex", background: "#F3F4F6", borderRadius: 10, padding: 4, gap: 4 }}>
          <button
            type="button"
            onClick={() => {
              setActiveCategory("delivery")
              setEditingSlot(null)
              setFeedback(null)
            }}
            style={{
              padding: "8px 16px",
              borderRadius: 8,
              border: "none",
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
              background: activeCategory === "delivery" ? "#FFFFFF" : "transparent",
              color: activeCategory === "delivery" ? "#17191C" : "#6B7280",
              boxShadow: activeCategory === "delivery" ? "0 1px 4px rgba(0,0,0,0.08)" : "none",
            }}
          >
            Delivery Addresses ({delivery.length}/3)
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveCategory("billing")
              setEditingSlot(null)
              setFeedback(null)
            }}
            style={{
              padding: "8px 16px",
              borderRadius: 8,
              border: "none",
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
              background: activeCategory === "billing" ? "#FFFFFF" : "transparent",
              color: activeCategory === "billing" ? "#17191C" : "#6B7280",
              boxShadow: activeCategory === "billing" ? "0 1px 4px rgba(0,0,0,0.08)" : "none",
            }}
          >
            Billing Addresses ({billing.length}/3)
          </button>
        </div>
      </div>

      {feedback && (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            marginBottom: 16,
            fontSize: 13,
            fontWeight: 600,
            background: feedback.type === "success" ? "#F0FDF4" : "#FEF2F2",
            color: feedback.type === "success" ? "#16A34A" : "#DC2626",
            border: `1px solid ${feedback.type === "success" ? "#BBF7D0" : "#FECACA"}`,
          }}
        >
          {feedback.text}
        </div>
      )}

      {loading ? (
        <p style={{ fontSize: 13.5, color: "#6B7280" }}>Loading saved addresses…</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
          {ADDRESS_TYPES.map((label) => {
            const saved = currentList.find((a) => a.label.toLowerCase() === label.toLowerCase())
            const isEditingThis =
              editingSlot?.isBilling === isBillingCategory && editingSlot?.label === label

            return (
              <div
                key={`${activeCategory}-${label}`}
                style={{
                  border: isEditingThis ? "1.5px solid #d40027" : "1px solid #E5E7EB",
                  borderRadius: 12,
                  padding: 16,
                  background: saved ? "#FFFFFF" : "#FAFAFA",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <span
                      style={{
                        display: "inline-block",
                        padding: "3px 10px",
                        borderRadius: 999,
                        fontSize: 12,
                        fontWeight: 800,
                        background: saved ? "#FEF2F2" : "#F3F4F6",
                        color: saved ? "#d40027" : "#4B5563",
                      }}
                    >
                      {label}
                    </span>
                    <span style={{ fontSize: 11.5, fontWeight: 600, color: "#6B7280" }}>
                      {isBillingCategory ? "Billing" : "Delivery"}
                    </span>
                  </div>

                  {saved ? (
                    <div style={{ fontSize: 13, color: "#374151", lineHeight: 1.5 }}>
                      <div style={{ fontWeight: 700, color: "#111827" }}>{saved.fullName}</div>
                      {saved.phoneNumber && <div>{saved.phoneNumber}</div>}
                      <div>{saved.addressLine1}</div>
                      {saved.addressLine2 && <div>{saved.addressLine2}</div>}
                      <div>
                        {saved.city}, {saved.state} — {saved.pincode}
                      </div>
                    </div>
                  ) : (
                    <p style={{ fontSize: 13, color: "#6B7280", margin: "4px 0 0" }}>
                      No {label.toLowerCase()} {isBillingCategory ? "billing" : "delivery"} address saved.
                    </p>
                  )}
                </div>

                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => openEditor(isBillingCategory, label, saved)}
                    style={{
                      flex: 1,
                      padding: "8px 12px",
                      borderRadius: 8,
                      border: "1px solid #D1D5DB",
                      background: "#FFFFFF",
                      color: "#111827",
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {saved ? "Edit Address" : `Add ${label}`}
                  </button>
                  {saved && (
                    <button
                      type="button"
                      onClick={() => handleDelete(saved)}
                      style={{
                        padding: "8px 10px",
                        borderRadius: 8,
                        border: "1px solid #FECACA",
                        background: "#FEF2F2",
                        color: "#DC2626",
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {editingSlot && (
        <form
          onSubmit={handleSave}
          style={{
            marginTop: 18,
            padding: 18,
            borderRadius: 12,
            border: "1px solid #E5E7EB",
            background: "#F9FAFB",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          <div style={{ fontSize: 14.5, fontWeight: 800, color: "#111827" }}>
            {editingSlot.isBilling ? "Billing" : "Delivery"} Address — {editingSlot.label}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Full Name *</label>
              <input
                type="text"
                required
                maxLength={100}
                value={form.fullName}
                onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="Recipient full name"
                style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13.5, boxSizing: "border-box" }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Phone Number</label>
              <input
                type="tel"
                maxLength={10}
                value={form.phoneNumber}
                onChange={(e) => setForm((p) => ({ ...p, phoneNumber: e.target.value.replace(/\D/g, "").slice(0, 10) }))}
                placeholder="10-digit mobile number"
                style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13.5, boxSizing: "border-box" }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>PIN Code *</label>
              <input
                type="text"
                required
                inputMode="numeric"
                maxLength={6}
                pattern="[1-9][0-9]{5}"
                value={form.pincode}
                onChange={(e) => setForm((p) => ({ ...p, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) }))}
                placeholder="380008"
                style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13.5, boxSizing: "border-box" }}
              />
              {pincodeLoading && /^[1-9][0-9]{5}$/.test(form.pincode.trim()) && (
                <div style={{ fontSize: 11.5, color: "#6B7280", marginTop: 4 }}>
                  Detecting city &amp; state…
                </div>
              )}
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>City *</label>
              <input
                type="text"
                required
                maxLength={100}
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                placeholder="Ahmedabad"
                style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13.5, boxSizing: "border-box" }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>State *</label>
              <input
                type="text"
                required
                maxLength={100}
                value={form.state}
                onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
                placeholder="Gujarat"
                style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13.5, boxSizing: "border-box" }}
              />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
                House / Flat No., Building Name *
              </label>
              <input
                type="text"
                required
                maxLength={200}
                value={form.addressLine1}
                onChange={(e) => setForm((p) => ({ ...p, addressLine1: e.target.value }))}
                placeholder="e.g. B-204, Shanti Niketan Residency"
                style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13.5, boxSizing: "border-box" }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
                Street, Area, Landmark
              </label>
              <input
                type="text"
                maxLength={200}
                value={form.addressLine2}
                onChange={(e) => setForm((p) => ({ ...p, addressLine2: e.target.value }))}
                placeholder="e.g. Maninagar Cross Road, Near Railway Station"
                style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13.5, boxSizing: "border-box" }}
              />
            </div>
          </div>

          <GoogleMapsAddressPicker
            apiKey={mapsApiKey}
            addressQuery={[form.addressLine1, form.addressLine2, form.city, form.state, form.pincode]
              .filter(Boolean)
              .join(", ")}
            initialLat={form.latitude}
            initialLng={form.longitude}
            confirmed={locationConfirmed}
            onAddressResolved={(resolved: ResolvedMapAddress) => {
              setLocationConfirmed(false)
              setForm((prev) => ({
                ...prev,
                addressLine2: resolved.addressLine || prev.addressLine2,
                city: resolved.city || prev.city,
                state: resolved.state || prev.state,
                pincode: resolved.postalCode || prev.pincode,
                latitude: resolved.lat,
                longitude: resolved.lng,
              }))
            }}
            onConfirmLocation={(coords) => {
              setForm((prev) => ({
                ...prev,
                latitude: coords.lat,
                longitude: coords.lng,
              }))
              setLocationConfirmed(true)
            }}
          />

          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="submit"
              disabled={saving}
              style={{
                padding: "9px 18px",
                borderRadius: 8,
                border: "none",
                background: "#d40027",
                color: "#FFFFFF",
                fontSize: 13,
                fontWeight: 700,
                cursor: saving ? "not-allowed" : "pointer",
              }}
            >
              {saving ? "Saving…" : "Save Address"}
            </button>
            <button
              type="button"
              onClick={() => setEditingSlot(null)}
              style={{
                padding: "9px 16px",
                borderRadius: 8,
                border: "1px solid #D1D5DB",
                background: "#FFFFFF",
                color: "#374151",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
