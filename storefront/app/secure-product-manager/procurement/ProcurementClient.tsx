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
    <div className="proc-page">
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
        <div style={{ marginBottom: 16, padding: "12px 16px", borderRadius: 10, background: "#ECFDF5", border: "1px solid #A7F3D0", color: "#065F46", fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>
          {banner}
        </div>
      )}
      {error && (
        <div style={{ marginBottom: 16, padding: "12px 16px", borderRadius: 10, background: "#FEF2F2", border: "1px solid #FECACA", color: "#B91C1C", fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>
          {error}
        </div>
      )}

      {/* Low Stock Products */}
      <div className="proc-card" style={{ marginBottom: 24 }}>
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
                <div style={{ minWidth: 0, flex: "1 1 220px" }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "#111827", overflowWrap: "anywhere" }}>{p.productName}</div>
                  <div style={{ fontSize: 12.5, color: "#6B7280", overflowWrap: "anywhere" }}>
                    SKU: {p.sku || p.productId} &middot; <strong>{p.stock} left</strong> (Reorder point: {p.reorderPoint})
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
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
      <div className="proc-top-grid">
        <form onSubmit={handleCreateVendor} className="proc-card">
          <h2 className="proc-section-title">Add Vendor</h2>
          <div style={{ display: "grid", gap: 12 }}>
            <input required className="proc-input" placeholder="Vendor Name (e.g. Orbit Supplies)" value={vName} onChange={(e) => setVName(e.target.value)} />
            <input required type="email" className="proc-input" placeholder="Vendor Email" value={vEmail} onChange={(e) => setVEmail(e.target.value)} />
            <input className="proc-input" placeholder="Default Warehouse" value={vWarehouse} onChange={(e) => setVWarehouse(e.target.value)} />
            <button type="submit" disabled={submitting} className="proc-btn-dark">
              Save Vendor
            </button>
          </div>
        </form>

        <form onSubmit={handleCreatePo} className="proc-card">
          <div style={{ marginBottom: 16 }}>
            <h2 className="proc-section-title" style={{ marginBottom: 4 }}>
              Create &amp; Email Purchase Order
            </h2>
            <p style={{ fontSize: 13, color: "#6B7280", margin: 0 }}>
              Select a supplier and product to issue a branded purchase order email.
            </p>
          </div>

          <div className="proc-po-grid">
            <div className="proc-field">
              <label htmlFor="po-vendor" className="proc-label">
                Vendor <span style={{ color: "#d40027" }}>*</span>
              </label>
              <select
                id="po-vendor"
                required
                className="proc-input proc-select"
                value={poVendorId}
                onChange={(e) => setPoVendorId(e.target.value)}
              >
                <option value="">Select Vendor</option>
                {vendors.map((v) => (
                  <option key={v.vendorId} value={v.vendorId}>
                    {v.name} ({v.email})
                  </option>
                ))}
              </select>
            </div>

            <div className="proc-field">
              <label htmlFor="po-product" className="proc-label">
                Product <span style={{ color: "#d40027" }}>*</span>
              </label>
              <select
                id="po-product"
                required
                className="proc-input proc-select"
                value={poProductId}
                onChange={(e) => setPoProductId(e.target.value)}
              >
                <option value="">Select Product</option>
                {allProducts.map((p) => (
                  <option key={p.productId} value={p.productId}>
                    {p.productName} (Stock: {p.stock})
                  </option>
                ))}
              </select>
            </div>

            <div className="proc-field">
              <label htmlFor="po-qty" className="proc-label">
                Quantity <span style={{ color: "#d40027" }}>*</span>
              </label>
              <input
                id="po-qty"
                required
                type="number"
                min={1}
                className="proc-input"
                placeholder="24"
                value={poQty}
                onChange={(e) => setPoQty(e.target.value)}
              />
            </div>

            <div className="proc-field">
              <label htmlFor="po-reply-by" className="proc-label">
                Reply By Date / Time
              </label>
              <input
                id="po-reply-by"
                className="proc-input"
                placeholder="e.g. 24 Dec, 11 AM IST"
                value={poReplyBy}
                onChange={(e) => setPoReplyBy(e.target.value)}
              />
            </div>

            <div className="proc-field">
              <label htmlFor="po-warehouse" className="proc-label">
                Ship to Warehouse
              </label>
              <input
                id="po-warehouse"
                className="proc-input"
                placeholder="Ahmedabad warehouse"
                value={poWarehouse}
                onChange={(e) => setPoWarehouse(e.target.value)}
              />
            </div>

            <div className="proc-field">
              <label htmlFor="po-notes" className="proc-label">
                Notes (optional)
              </label>
              <input
                id="po-notes"
                className="proc-input"
                placeholder="Delivery or packing instructions"
                value={poNotes}
                onChange={(e) => setPoNotes(e.target.value)}
              />
            </div>

            <div className="proc-po-actions">
              <button
                type="submit"
                disabled={submitting || !poVendorId || !poProductId}
                className="proc-btn-primary"
              >
                {submitting ? "Sending Purchase Order..." : "Send Purchase Order Email"}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Purchase Orders Table */}
      <div className="proc-card">
        <h2 style={{ fontSize: 16, fontWeight: 800, margin: "0 0 12px", color: "#111827" }}>
          Recent Purchase Orders ({pos.length})
        </h2>
        {pos.length === 0 ? (
          <div style={{ fontSize: 14, color: "#6B7280" }}>No purchase orders issued yet.</div>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {pos.map((po) => (
              <div key={po.poId} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", border: "1px solid #E5E7EB", borderRadius: 10, fontSize: 13.5, flexWrap: "wrap", gap: 8 }}>
                <div style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                  <strong style={{ fontFamily: "monospace", color: "#d40027" }}>{po.poId}</strong> &middot; {po.productName} (Qty {po.quantity}) &rarr; {po.vendor.name}
                </div>
                <div style={{ color: "#6B7280", fontSize: 12.5, overflowWrap: "anywhere" }}>
                  {po.status} &middot; {po.warehouse}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <style jsx>{`
        .proc-page {
          width: 100%;
          max-width: 1120px;
          padding: 16px;
          box-sizing: border-box;
          overflow-x: hidden;
        }
        .proc-top-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 16px;
          margin-bottom: 24px;
        }
        .proc-card {
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 14px;
          padding: 16px;
          min-width: 0;
          max-width: 100%;
          box-sizing: border-box;
        }
        .proc-section-title {
          font-size: 16.5px;
          font-weight: 800;
          margin: 0 0 14px;
          color: #111827;
        }
        .proc-po-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 14px;
        }
        .proc-field {
          display: flex;
          flex-direction: column;
          gap: 6px;
          min-width: 0;
        }
        .proc-label {
          font-size: 12.5px;
          font-weight: 700;
          color: #374151;
        }
        .proc-input {
          width: 100%;
          min-width: 0;
          max-width: 100%;
          height: 42px;
          padding: 9px 12px;
          border-radius: 8px;
          border: 1px solid #d1d5db;
          background: #ffffff;
          color: #111827;
          font-size: 14px;
          box-sizing: border-box;
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
        }
        .proc-input:hover {
          border-color: #9ca3af;
        }
        .proc-input:focus {
          outline: none;
          border-color: #d40027;
          box-shadow: 0 0 0 3px rgba(212, 0, 39, 0.12);
        }
        .proc-select {
          text-overflow: ellipsis;
          overflow: hidden;
          white-space: nowrap;
        }
        .proc-po-actions {
          grid-column: 1 / -1;
          padding-top: 2px;
        }
        .proc-btn-dark,
        .proc-btn-primary {
          width: 100%;
          min-height: 44px;
          padding: 10px 16px;
          border-radius: 8px;
          border: none;
          color: #ffffff;
          font-size: 14px;
          cursor: pointer;
          box-sizing: border-box;
          transition: background-color 0.15s ease, opacity 0.15s ease;
        }
        .proc-btn-dark {
          background: #17191c;
          font-weight: 700;
        }
        .proc-btn-dark:hover:not(:disabled) {
          background: #2b2f36;
        }
        .proc-btn-primary {
          background: #d40027;
          font-weight: 800;
        }
        .proc-btn-primary:hover:not(:disabled) {
          background: #b80022;
        }
        .proc-btn-dark:disabled,
        .proc-btn-primary:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }
        @media (min-width: 640px) {
          .proc-po-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (min-width: 768px) {
          .proc-page {
            padding: 28px 32px;
          }
          .proc-card {
            padding: 20px;
          }
          .proc-top-grid {
            gap: 20px;
          }
        }
        @media (min-width: 960px) {
          .proc-top-grid {
            grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
            align-items: start;
          }
        }
      `}</style>
    </div>
  )
}
