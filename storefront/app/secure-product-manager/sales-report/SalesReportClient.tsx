"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { formatPrice } from "@/lib/format"
import type { SalesPeriod, SalesReportResult } from "@/lib/sales-report"

const PERIOD_OPTIONS: Array<{ id: SalesPeriod; label: string }> = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "yearly", label: "Yearly" },
  { id: "custom", label: "Custom Dates" },
]

function formatIstDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export default function SalesReportClient() {
  const [period, setPeriod] = useState<SalesPeriod>("monthly")
  const [offset, setOffset] = useState(0)
  const [customStart, setCustomStart] = useState("")
  const [customEnd, setCustomEnd] = useState("")
  const [appliedCustom, setAppliedCustom] = useState<{ start: string; end: string } | null>(null)
  const [customError, setCustomError] = useState("")

  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [paymentStatus, setPaymentStatus] = useState("all")
  const [orderStatus, setOrderStatus] = useState("all")
  const [sortBy, setSortBy] = useState<"date" | "amount">("date")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc")
  const [page, setPage] = useState(1)

  const [report, setReport] = useState<SalesReportResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search)
      setPage(1)
    }, 350)
    return () => clearTimeout(t)
  }, [search])

  const buildQueryParams = useCallback(
    (format: "json" | "csv" = "json") => {
      const sp = new URLSearchParams()
      sp.set("period", period)
      if (period === "custom" && appliedCustom) {
        sp.set("startDate", appliedCustom.start)
        sp.set("endDate", appliedCustom.end)
      } else {
        sp.set("offset", String(offset))
      }
      if (debouncedSearch.trim()) sp.set("search", debouncedSearch.trim())
      if (paymentStatus !== "all") sp.set("paymentStatus", paymentStatus)
      if (orderStatus !== "all") sp.set("orderStatus", orderStatus)
      sp.set("sortBy", sortBy)
      sp.set("sortDir", sortDir)
      sp.set("page", String(page))
      sp.set("limit", "15")
      sp.set("format", format)
      return sp.toString()
    },
    [period, offset, appliedCustom, debouncedSearch, paymentStatus, orderStatus, sortBy, sortDir, page]
  )

  const fetchReport = useCallback(async () => {
    if (period === "custom" && !appliedCustom) return
    setLoading(true)
    setError("")
    try {
      const res = await fetch(`/api/product-manager/sales-report?${buildQueryParams("json")}`, {
        cache: "no-store",
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || "Failed to load sales report.")
        return
      }
      setReport(data)
    } catch {
      setError("Network error while loading sales report.")
    } finally {
      setLoading(false)
    }
  }, [period, appliedCustom, buildQueryParams])

  useEffect(() => {
    void fetchReport()
  }, [fetchReport])

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault()
    if (!customStart || !customEnd) {
      setCustomError("Select both start and end dates.")
      return
    }
    if (customStart > customEnd) {
      setCustomError("Start date cannot be later than end date.")
      return
    }
    setCustomError("")
    setPage(1)
    setAppliedCustom({ start: customStart, end: customEnd })
  }

  const handleExportCsv = async () => {
    setExporting(true)
    try {
      const res = await fetch(`/api/product-manager/sales-report?${buildQueryParams("csv")}`)
      if (!res.ok) {
        setError("Failed to export CSV report.")
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `claspo-sales-report-${report?.range.startIstDate || "export"}.csv`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch {
      setError("Failed to export CSV report.")
    } finally {
      setExporting(false)
    }
  }

  const toggleSort = (field: "date" | "amount") => {
    if (sortBy === field) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"))
    } else {
      setSortBy(field)
      setSortDir("desc")
    }
    setPage(1)
  }

  const summary = report?.summary
  const trend = report?.revenueTrend || []
  const maxTrendRev = Math.max(1, ...trend.map((t) => t.revenue))
  const overview = report?.ordersOverview || { successful: 0, pending: 0, cancelled: 0 }
  const maxOverview = Math.max(1, overview.successful, overview.pending, overview.cancelled)
  const topProducts = report?.topProducts || []
  const maxProdQty = Math.max(1, ...topProducts.map((p) => p.quantity))
  const categories = report?.categoryPerformance || []
  const maxCatRev = Math.max(1, ...categories.map((c) => c.revenue))

  return (
    <div style={{ maxWidth: 1280, margin: "0 auto", padding: "24px 20px 60px" }}>
      {/* Header */}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 16, marginBottom: 22 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 900, color: "#111827", margin: "0 0 6px" }}>
            Sales Report &amp; Analytics
          </h1>
          <p style={{ fontSize: 13.5, color: "#6B7280", margin: 0 }}>
            Reporting Period (IST):{" "}
            <strong style={{ color: "#111827" }}>{report?.range.label || "Loading…"}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={exporting || loading || !report}
          style={{
            padding: "10px 18px",
            borderRadius: 8,
            border: "none",
            background: "#111827",
            color: "#FFFFFF",
            fontSize: 13.5,
            fontWeight: 700,
            cursor: exporting || loading || !report ? "not-allowed" : "pointer",
            opacity: exporting || loading || !report ? 0.65 : 1,
          }}
        >
          {exporting ? "Exporting CSV…" : "Export CSV Report"}
        </button>
      </div>

      {/* Period Filters */}
      <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 14, padding: 16, marginBottom: 20 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {PERIOD_OPTIONS.map((opt) => {
              const active = period === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setPeriod(opt.id)
                    setOffset(0)
                    setPage(1)
                    setCustomError("")
                  }}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 8,
                    border: active ? "1.5px solid #d40027" : "1px solid #D1D5DB",
                    background: active ? "#FFF5F6" : "#FFFFFF",
                    color: active ? "#d40027" : "#374151",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>

          {period !== "custom" && (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button
                type="button"
                onClick={() => {
                  setOffset((o) => o - 1)
                  setPage(1)
                }}
                style={{ padding: "7px 12px", borderRadius: 8, border: "1px solid #D1D5DB", background: "#FFFFFF", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}
              >
                ← Previous
              </button>
              <button
                type="button"
                disabled={offset === 0}
                onClick={() => {
                  setOffset(0)
                  setPage(1)
                }}
                style={{
                  padding: "7px 12px",
                  borderRadius: 8,
                  border: "1px solid #D1D5DB",
                  background: offset === 0 ? "#F3F4F6" : "#FFFFFF",
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: offset === 0 ? "default" : "pointer",
                }}
              >
                Current
              </button>
              <button
                type="button"
                disabled={offset >= 0}
                onClick={() => {
                  setOffset((o) => Math.min(0, o + 1))
                  setPage(1)
                }}
                style={{
                  padding: "7px 12px",
                  borderRadius: 8,
                  border: "1px solid #D1D5DB",
                  background: offset >= 0 ? "#F3F4F6" : "#FFFFFF",
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: offset >= 0 ? "not-allowed" : "pointer",
                }}
              >
                Next →
              </button>
            </div>
          )}
        </div>

        {period === "custom" && (
          <form onSubmit={handleApplyCustom} style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: 12, marginTop: 14, paddingTop: 14, borderTop: "1px solid #F3F4F6" }}>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Start Date (IST)</label>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>End Date (IST)</label>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
              />
            </div>
            <button
              type="submit"
              style={{ padding: "9px 16px", borderRadius: 8, border: "none", background: "#d40027", color: "#FFFFFF", fontSize: 13, fontWeight: 700, cursor: "pointer" }}
            >
              Apply Range
            </button>
            {customError && <span style={{ fontSize: 12.5, fontWeight: 700, color: "#DC2626" }}>{customError}</span>}
          </form>
        )}
      </div>

      {error && (
        <div role="alert" style={{ padding: "12px 16px", borderRadius: 10, background: "#FEF2F2", border: "1px solid #FECACA", color: "#DC2626", fontSize: 13.5, fontWeight: 700, marginBottom: 18 }}>
          {error}
        </div>
      )}

      {/* 6 Top KPI Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))", gap: 14, marginBottom: 20 }}>
        {[
          { label: "Total Sales Revenue", value: formatPrice(summary?.totalRevenue || 0), accent: "#d40027" },
          { label: "Total Orders", value: String(summary?.totalOrders || 0), accent: "#111827" },
          { label: "Successful Orders", value: String(summary?.successfulOrders || 0), accent: "#15803D" },
          { label: "Cancelled Orders", value: String(summary?.cancelledOrders || 0), accent: "#B91C1C" },
          { label: "Total Products Sold", value: String(summary?.totalProductsSold || 0), accent: "#1D4ED8" },
          { label: "Average Order Value", value: formatPrice(summary?.averageOrderValue || 0), accent: "#7C3AED" },
        ].map((card) => (
          <div key={card.label} style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 12, padding: "16px 18px" }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: "uppercase", color: "#6B7280", letterSpacing: "0.04em" }}>
              {card.label}
            </div>
            <div style={{ fontSize: 22, fontWeight: 900, color: card.accent, marginTop: 6 }}>
              {loading && !report ? "…" : card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Detailed Financial Breakdown */}
      <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 14, padding: 18, marginBottom: 20 }}>
        <h2 style={{ fontSize: 15, fontWeight: 800, color: "#111827", margin: "0 0 12px" }}>
          Sales Summary (Successful Paid Orders)
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 12 }}>
          {[
            { k: "Gross Sales (Incl. GST)", v: formatPrice(summary?.grossSales || 0) },
            { k: "Net Sales", v: formatPrice(summary?.netSales || 0) },
            { k: "Total GST Collected", v: formatPrice(summary?.totalGst || 0) },
            { k: "Delivery Charges", v: formatPrice(summary?.totalDeliveryCharges || 0) },
            { k: "Total Discounts", v: formatPrice(summary?.totalDiscounts || 0) },
            { k: "Wallet Usage", v: formatPrice(summary?.totalWalletUsage || 0) },
            { k: "Successful Payments", v: String(summary?.successfulPaymentsCount || 0) },
            { k: "Pending Payments", v: String(summary?.pendingPaymentsCount || 0) },
            { k: "Refunded Amount", v: formatPrice(summary?.refundedAmount || 0) },
          ].map((item) => (
            <div key={item.k} style={{ padding: "10px 12px", borderRadius: 8, background: "#F9FAFB", border: "1px solid #F3F4F6" }}>
              <div style={{ fontSize: 11.5, fontWeight: 600, color: "#6B7280" }}>{item.k}</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: "#111827", marginTop: 3 }}>{item.v}</div>
            </div>
          ))}
        </div>
      </div>

      {/* 4 Charts Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16, marginBottom: 22 }}>
        {/* A. Revenue Trend Line Chart */}
        <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 14, padding: 18 }}>
          <h3 style={{ fontSize: 14.5, fontWeight: 800, color: "#111827", margin: "0 0 12px" }}>Revenue Trend</h3>
          {trend.length === 0 ? (
            <p style={{ fontSize: 13, color: "#6B7280" }}>No paid revenue recorded in this period.</p>
          ) : (
            <div>
              <svg viewBox="0 0 420 140" style={{ width: "100%", height: 150, overflow: "visible" }}>
                <line x1="20" y1="120" x2="405" y2="120" stroke="#E5E7EB" strokeWidth="1" />
                {trend.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#d40027"
                    strokeWidth="2.5"
                    points={trend
                      .map((pt, i) => {
                        const x = 25 + (i / Math.max(1, trend.length - 1)) * 370
                        const y = 115 - (pt.revenue / maxTrendRev) * 95
                        return `${x},${y}`
                      })
                      .join(" ")}
                  />
                )}
                {trend.map((pt, i) => {
                  const x = trend.length === 1 ? 210 : 25 + (i / (trend.length - 1)) * 370
                  const y = 115 - (pt.revenue / maxTrendRev) * 95
                  return (
                    <g key={pt.bucket}>
                      <circle cx={x} cy={y} r="4" fill="#d40027" />
                      <title>{`${pt.label}: ${formatPrice(pt.revenue)} (${pt.orders} orders)`}</title>
                    </g>
                  )
                })}
              </svg>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#6B7280", marginTop: 4 }}>
                <span>{trend[0]?.label}</span>
                <span>Peak: {formatPrice(maxTrendRev)}</span>
                <span>{trend[trend.length - 1]?.label}</span>
              </div>
            </div>
          )}
        </div>

        {/* B. Orders Overview Bar Chart */}
        <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 14, padding: 18 }}>
          <h3 style={{ fontSize: 14.5, fontWeight: 800, color: "#111827", margin: "0 0 12px" }}>Orders Overview</h3>
          <div style={{ display: "grid", gap: 12 }}>
            {[
              { label: "Successful", count: overview.successful, color: "#16A34A" },
              { label: "Pending", count: overview.pending, color: "#D97706" },
              { label: "Cancelled", count: overview.cancelled, color: "#DC2626" },
            ].map((bar) => (
              <div key={bar.label}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>
                  <span>{bar.label}</span>
                  <span>{bar.count}</span>
                </div>
                <div style={{ height: 10, borderRadius: 999, background: "#F3F4F6", overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${Math.round((bar.count / maxOverview) * 100)}%`,
                      height: "100%",
                      background: bar.color,
                      borderRadius: 999,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* C. Top Selling Products */}
        <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 14, padding: 18 }}>
          <h3 style={{ fontSize: 14.5, fontWeight: 800, color: "#111827", margin: "0 0 12px" }}>Top Selling Products</h3>
          {topProducts.length === 0 ? (
            <p style={{ fontSize: 13, color: "#6B7280" }}>No product sales in this period.</p>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {topProducts.slice(0, 5).map((p) => (
                <div key={p.productId}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 700, gap: 8 }}>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
                    <span style={{ flexShrink: 0 }}>{p.quantity} sold · {formatPrice(p.revenue)}</span>
                  </div>
                  <div style={{ height: 7, borderRadius: 999, background: "#F3F4F6", marginTop: 4, overflow: "hidden" }}>
                    <div style={{ width: `${Math.round((p.quantity / maxProdQty) * 100)}%`, height: "100%", background: "#2563EB", borderRadius: 999 }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* D. Category Performance */}
        <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 14, padding: 18 }}>
          <h3 style={{ fontSize: 14.5, fontWeight: 800, color: "#111827", margin: "0 0 12px" }}>Category Performance</h3>
          {categories.length === 0 ? (
            <p style={{ fontSize: 13, color: "#6B7280" }}>No category sales in this period.</p>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {categories.map((c) => (
                <div key={c.category}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 700, gap: 8 }}>
                    <span>{c.category}</span>
                    <span>{c.quantity} qty · {formatPrice(c.revenue)}</span>
                  </div>
                  <div style={{ height: 7, borderRadius: 999, background: "#F3F4F6", marginTop: 4, overflow: "hidden" }}>
                    <div style={{ width: `${Math.round((c.revenue / maxCatRev) * 100)}%`, height: "100%", background: "#7C3AED", borderRadius: 999 }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Detailed Sales Table */}
      <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 14, padding: 18 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14 }}>
          <h2 style={{ fontSize: 16, fontWeight: 800, color: "#111827", margin: 0 }}>
            Detailed Sales Report ({report?.pagination.total || 0})
          </h2>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <input
              type="text"
              placeholder="Search Order ID, name, email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13, minWidth: 210 }}
            />
            <select
              value={paymentStatus}
              onChange={(e) => {
                setPaymentStatus(e.target.value)
                setPage(1)
              }}
              style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
            >
              <option value="all">All Payment Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
              <option value="Failed">Failed</option>
            </select>
            <select
              value={orderStatus}
              onChange={(e) => {
                setOrderStatus(e.target.value)
                setPage(1)
              }}
              style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
            >
              <option value="all">All Order Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Accepted">Accepted</option>
              <option value="Packing">Packing</option>
              <option value="Ready to Ship">Ready to Ship</option>
              <option value="Shipping">Shipping</option>
              <option value="Collected">Collected</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
            <thead>
              <tr style={{ borderBottom: "2px solid #E5E7EB", textAlign: "left", color: "#4B5563" }}>
                <th style={{ padding: "10px 8px" }}>Order ID</th>
                <th style={{ padding: "10px 8px", cursor: "pointer" }} onClick={() => toggleSort("date")}>
                  Date (IST) {sortBy === "date" ? (sortDir === "desc" ? "↓" : "↑") : ""}
                </th>
                <th style={{ padding: "10px 8px" }}>Customer</th>
                <th style={{ padding: "10px 8px" }}>Products</th>
                <th style={{ padding: "10px 8px" }}>Qty</th>
                <th style={{ padding: "10px 8px" }}>Subtotal</th>
                <th style={{ padding: "10px 8px" }}>GST</th>
                <th style={{ padding: "10px 8px" }}>Discount</th>
                <th style={{ padding: "10px 8px" }}>Delivery</th>
                <th style={{ padding: "10px 8px", cursor: "pointer" }} onClick={() => toggleSort("amount")}>
                  Final {sortBy === "amount" ? (sortDir === "desc" ? "↓" : "↑") : ""}
                </th>
                <th style={{ padding: "10px 8px" }}>Payment</th>
                <th style={{ padding: "10px 8px" }}>Order Status</th>
              </tr>
            </thead>
            <tbody>
              {loading && !report ? (
                <tr>
                  <td colSpan={12} style={{ padding: 24, textAlign: "center", color: "#6B7280" }}>
                    Loading sales report…
                  </td>
                </tr>
              ) : (report?.orders.length || 0) === 0 ? (
                <tr>
                  <td colSpan={12} style={{ padding: 24, textAlign: "center", color: "#6B7280" }}>
                    No orders match the selected filters in this period.
                  </td>
                </tr>
              ) : (
                report!.orders.map((row) => (
                  <tr key={row.orderId} style={{ borderBottom: "1px solid #F3F4F6" }}>
                    <td style={{ padding: "10px 8px", fontWeight: 700 }}>
                      <Link
                        href={`/secure-product-manager/orders/${encodeURIComponent(row.orderId)}`}
                        style={{ color: "#d40027", textDecoration: "none" }}
                      >
                        {row.orderNumber || row.orderId}
                      </Link>
                    </td>
                    <td style={{ padding: "10px 8px", whiteSpace: "nowrap" }}>{formatIstDateTime(row.createdAt)}</td>
                    <td style={{ padding: "10px 8px" }}>
                      <div style={{ fontWeight: 700 }}>{row.customerName}</div>
                      <div style={{ fontSize: 11.5, color: "#6B7280" }}>{row.email}</div>
                    </td>
                    <td style={{ padding: "10px 8px", maxWidth: 240 }}>{row.productDetails}</td>
                    <td style={{ padding: "10px 8px" }}>{row.quantity}</td>
                    <td style={{ padding: "10px 8px" }}>{formatPrice(row.subtotal)}</td>
                    <td style={{ padding: "10px 8px" }}>{formatPrice(row.gst)}</td>
                    <td style={{ padding: "10px 8px" }}>{formatPrice(row.discount)}</td>
                    <td style={{ padding: "10px 8px" }}>{formatPrice(row.deliveryCharge)}</td>
                    <td style={{ padding: "10px 8px", fontWeight: 800 }}>{formatPrice(row.finalAmount)}</td>
                    <td style={{ padding: "10px 8px" }}>{row.paymentStatus}</td>
                    <td style={{ padding: "10px 8px" }}>{row.orderStatus}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {report && report.pagination.totalPages > 1 && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14 }}>
            <span style={{ fontSize: 12.5, color: "#6B7280" }}>
              Page {report.pagination.page} of {report.pagination.totalPages}
            </span>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                style={{ padding: "6px 12px", borderRadius: 6, border: "1px solid #D1D5DB", background: "#FFFFFF", fontSize: 12.5, fontWeight: 700, cursor: page <= 1 ? "not-allowed" : "pointer" }}
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= report.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                style={{ padding: "6px 12px", borderRadius: 6, border: "1px solid #D1D5DB", background: "#FFFFFF", fontSize: 12.5, fontWeight: 700, cursor: page >= report.pagination.totalPages ? "not-allowed" : "pointer" }}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
