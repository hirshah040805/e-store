"use client"

import { useCallback, useEffect, useState } from "react"

interface ProductRow {
  productId: string
  productName: string
  sku: string
  stock: number
  reorderPoint: number
  lowStockAlertedAt: string | null
}

interface VendorRow {
  vendorId: string
  name: string
  email: string
  phone: string
  warehouse: string
}

interface PoRow {
  poId: string
  productName: string
  sku: string
  quantity: number
  warehouse: string
  replyBy: string
  status: string
  createdAt: string
  emailSentAt: string | null
  vendor: { name: string; email: string }
}

export default function ProcurementClient() {
  const [lowStock, setLowStock] = useState<ProductRow[]>([])
  const [allProducts, setAllProducts] = useState<ProductRow[]>([])
  const [vendors, setVendors] = useState<VendorRow[]>([])
  const [pos, setPos] = useState<PoRow[]>([])
  const [loading, setLoading] = useState(true)
  const [banner, setBanner] = useState("")
  const [error, setError] = useState("")

  // Vendor form
  const [vName, setVName] = useState("")
  const [vEmail, setVEmail] = useState("")
  const [vWarehouse, setVWarehouse] = useState("Ahmedabad warehouse")

  // PO form
  const [poVendorId, setPoVendorId] = useState("")
  const [poProductId, setPoProductId] = useState("")
  const [poQty, setPoQty] = useState("24")
  const [poWarehouse, setPoWarehouse] = useState("Ahmedabad warehouse")
  const [poReplyBy, setPoReplyBy] = useState("")
  const [poNotes, setPoNotes] = useState("")
  const [submitting, setSubmitting] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/product-manager/procurement", { cache: "no-store" })
      const text = await res.text()
      const data = text ? JSON.parse(text) : {}
      if (!res.ok) throw new Error(data.error || `Failed to load procurement data (HTTP ${res.status})`)
      setLowStock(data.lowStockProducts ?? [])
      setAllProducts(data.allProducts ?? [])
      setVendors(data.vendors ?? [])
      setPos(data.purchaseOrders ?? [])
      if (!poVendorId && data.vendors?.[0]?.vendorId) setPoVendorId(data.vendors[0].vendorId)
      if (!poProductId && data.allProducts?.[0]?.productId) setPoProductId(data.allProducts[0].productId)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load")
    } finally {
      setLoading(false)
    }
  }, [poProductId, poVendorId])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const sendLowStockAlert = async (productId: string, name: string) => {
    setError("")
    setBanner("")
    const res = await fetch("/api/product-manager/procurement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "send_low_stock_alert", productId }),
    })
    const data = await res.json()
    if (!res.ok) {
      setError(data.error || "Failed to send alert")
      return
    }
    setBanner(`Owner low-stock email sent for ${name}.`)
    void loadData()
  }

  const handleCreateVendor = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError("")
    setBanner("")
    try {
      const res = await fetch("/api/product-manager/procurement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_vendor",
          name: vName,
          email: vEmail,
          warehouse: vWarehouse,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to add vendor")
      setVName("")
      setVEmail("")
      setBanner(`Vendor "${data.vendor.name}" added.`)
      await loadData()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed")
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError("")
    setBanner("")
    try {
      const res = await fetch("/api/product-manager/procurement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_po",
          vendorId: poVendorId,
          productId: poProductId,
          quantity: Number(poQty) || 1,
          warehouse: poWarehouse,
          replyBy: poReplyBy,
          notes: poNotes,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to create PO")
      setPoNotes("")
      setBanner(`Purchase Order ${data.purchaseOrder.poId} created and emailed to ${data.purchaseOrder.vendor.email}.`)
      await loadData()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={{ padding: "28px 32px", maxWidth: 1120 }}>
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "#d40027", textTransform: "uppercase" }}>
          INVENTORY &amp; PROCUREMENT
        </div>
        <h1 style={{ fontSize: 24, fontWeight: 900, color: "#111827", margin: "4px 0 6px" }}>
          Low-Stock Alerts &amp; Vendor Purchase Orders
        </h1>
        <p style={{ fontSize: 14, color: "#6B7280", margin: 0 }}>
          Monitor products below reorder point, email owner restock alerts, and issue branded Purchase Orders to suppliers.
        </p>
      </div>

      {banner && (
        <div style={{ marginBottom: 16, padding: "12px 16px", borderRadius: 10, background: "#ECFDF5", border: "1px solid #A7F3D0", color: "#065F46", fontSize: 14, fontWeight: 600 }}>
          {banner}
        </div>
      )}
      {error && (
        <div style={{ marginBottom: 16, padding: "12px 16px", borderRadius: 10, background: "#FEF2F2", border: "1px solid #FECACA", color: "#B91C1C", fontSize: 14, fontWeight: 600 }}>
          {error}
        </div>
      )}

      {/* Low Stock Products */}
      <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 14, padding: 20, marginBottom: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 800, margin: "0 0 12px", color: "#111827" }}>
          Low-Stock Products ({lowStock.length})
        </h2>
        {loading ? (
          <div style={{ fontSize: 14, color: "#6B7280" }}>Loading...</div>
        ) : lowStock.length === 0 ? (
          <div style={{ fontSize: 14, color: "#6B7280" }}>All active products are above their reorder point.</div>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {lowStock.map((p) => (
              <div
                key={p.productId}
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 10, background: "#FFF5F6", border: "1px solid #FAD1D8", flexWrap: "wrap" }}
              >
                <div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "#111827" }}>{p.productName}</div>
                  <div style={{ fontSize: 12.5, color: "#6B7280" }}>
                    SKU: {p.sku || p.productId} &middot; <strong>{p.stock} left</strong> (Reorder point: {p.reorderPoint})
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => sendLowStockAlert(p.productId, p.productName)}
                    style={{ padding: "8px 14px", borderRadius: 8, border: "none", background: "#d40027", color: "#FFFFFF", fontWeight: 700, fontSize: 13, cursor: "pointer" }}
                  >
                    Send Low-Stock Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setPoProductId(p.productId)}
                    style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #D1D5DB", background: "#FFFFFF", color: "#111827", fontWeight: 700, fontSize: 13, cursor: "pointer" }}
                  >
                    Select for PO
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Vendor + Create PO */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 20, marginBottom: 24 }}>
        <form onSubmit={handleCreateVendor} style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 14, padding: 20 }}>
          <h2 style={{ fontSize: 16, fontWeight: 800, margin: "0 0 14px", color: "#111827" }}>Add Vendor</h2>
          <div style={{ display: "grid", gap: 10 }}>
            <input required placeholder="Vendor Name (e.g. Orbit Supplies)" value={vName} onChange={(e) => setVName(e.target.value)} style={{ padding: "9px 12px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 14 }} />
            <input required type="email" placeholder="Vendor Email" value={vEmail} onChange={(e) => setVEmail(e.target.value)} style={{ padding: "9px 12px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 14 }} />
            <input placeholder="Default Warehouse" value={vWarehouse} onChange={(e) => setVWarehouse(e.target.value)} style={{ padding: "9px 12px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 14 }} />
            <button type="submit" disabled={submitting} style={{ padding: "10px 16px", borderRadius: 8, border: "none", background: "#17191c", color: "#FFFFFF", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
              Save Vendor
            </button>
          </div>
        </form>

        <form onSubmit={handleCreatePo} style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 14, padding: 20 }}>
          <h2 style={{ fontSize: 16, fontWeight: 800, margin: "0 0 14px", color: "#111827" }}>Create &amp; Email Purchase Order</h2>
          <div style={{ display: "grid", gap: 10 }}>
            <select required value={poVendorId} onChange={(e) => setPoVendorId(e.target.value)} style={{ padding: "9px 12px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 14 }}>
              <option value="">Select Vendor</option>
              {vendors.map((v) => (
                <option key={v.vendorId} value={v.vendorId}>{v.name} ({v.email})</option>
              ))}
            </select>
            <select required value={poProductId} onChange={(e) => setPoProductId(e.target.value)} style={{ padding: "9px 12px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 14 }}>
              <option value="">Select Product</option>
              {allProducts.map((p) => (
                <option key={p.productId} value={p.productId}>{p.productName} (Stock: {p.stock})</option>
              ))}
            </select>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <input required type="number" min={1} placeholder="Quantity" value={poQty} onChange={(e) => setPoQty(e.target.value)} style={{ padding: "9px 12px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 14 }} />
              <input placeholder="Reply by (e.g. 24 Dec, 11 AM IST)" value={poReplyBy} onChange={(e) => setPoReplyBy(e.target.value)} style={{ padding: "9px 12px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 14 }} />
            </div>
            <input placeholder="Ship to warehouse" value={poWarehouse} onChange={(e) => setPoWarehouse(e.target.value)} style={{ padding: "9px 12px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 14 }} />
            <input placeholder="Notes (optional)" value={poNotes} onChange={(e) => setPoNotes(e.target.value)} style={{ padding: "9px 12px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 14 }} />
            <button type="submit" disabled={submitting || !poVendorId || !poProductId} style={{ padding: "10px 16px", borderRadius: 8, border: "none", background: "#d40027", color: "#FFFFFF", fontWeight: 800, fontSize: 14, cursor: "pointer" }}>
              Send Purchase Order Email
            </button>
          </div>
        </form>
      </div>

      {/* Purchase Orders Table */}
      <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 14, padding: 20 }}>
        <h2 style={{ fontSize: 16, fontWeight: 800, margin: "0 0 12px", color: "#111827" }}>
          Recent Purchase Orders ({pos.length})
        </h2>
        {pos.length === 0 ? (
          <div style={{ fontSize: 14, color: "#6B7280" }}>No purchase orders issued yet.</div>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {pos.map((po) => (
              <div key={po.poId} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", border: "1px solid #E5E7EB", borderRadius: 10, fontSize: 13.5, flexWrap: "wrap", gap: 8 }}>
                <div>
                  <strong style={{ fontFamily: "monospace", color: "#d40027" }}>{po.poId}</strong> &middot; {po.productName} (Qty {po.quantity}) &rarr; {po.vendor.name}
                </div>
                <div style={{ color: "#6B7280", fontSize: 12.5 }}>
                  {po.status} &middot; {po.warehouse}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
