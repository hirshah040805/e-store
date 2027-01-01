import { NextRequest, NextResponse } from "next/server"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canAccessPMApiPath } from "@/lib/pm-roles"
import {
  generateSalesReport,
  resolveSalesDateRange,
  type SalesPeriod,
} from "@/lib/sales-report"

function csvEscape(val: unknown): string {
  const s = String(val ?? "")
  if (s.includes(",") || s.includes('"') || s.includes("\n") || s.includes("\r")) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

function buildCsvReport(report: Awaited<ReturnType<typeof generateSalesReport>>): string {
  const lines: string[] = []
  lines.push("CLASPO SALES REPORT")
  lines.push(`Reporting Period,${csvEscape(report.range.label)} (${report.range.startIstDate} to ${report.range.endIstDate} IST)`)
  lines.push("")
  lines.push("SUMMARY METRICS")
  lines.push(`Gross Sales (INR),${report.summary.grossSales}`)
  lines.push(`Net Sales / Total Revenue (INR),${report.summary.netSales}`)
  lines.push(`Total GST Collected (INR),${report.summary.totalGst}`)
  lines.push(`Total Delivery Charges (INR),${report.summary.totalDeliveryCharges}`)
  lines.push(`Total Discounts (INR),${report.summary.totalDiscounts}`)
  lines.push(`Total Wallet Usage (INR),${report.summary.totalWalletUsage}`)
  lines.push(`Refunded Amount (INR),${report.summary.refundedAmount}`)
  lines.push(`Total Orders,${report.summary.totalOrders}`)
  lines.push(`Successful Orders,${report.summary.successfulOrders}`)
  lines.push(`Pending Orders,${report.summary.pendingOrders}`)
  lines.push(`Cancelled Orders,${report.summary.cancelledOrders}`)
  lines.push(`Successful Payments,${report.summary.successfulPaymentsCount}`)
  lines.push(`Pending Payments,${report.summary.pendingPaymentsCount}`)
  lines.push(`Failed Payments,${report.summary.failedPayments}`)
  lines.push(`Total Products Sold,${report.summary.totalProductsSold}`)
  lines.push(`Average Order Value (INR),${report.summary.averageOrderValue}`)
  lines.push("")
  lines.push(
    [
      "Order ID",
      "Order Number",
      "Order Date (IST)",
      "Customer Name",
      "Customer Email",
      "Product Details",
      "Quantity",
      "Subtotal",
      "GST",
      "Discount",
      "Delivery Charge",
      "Wallet Used",
      "Final Order Amount",
      "Payment Status",
      "Order Status",
    ].join(",")
  )

  for (const row of report.orders) {
    const istDate = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(row.createdAt))

    lines.push(
      [
        csvEscape(row.orderId),
        csvEscape(row.orderNumber),
        csvEscape(istDate),
        csvEscape(row.customerName),
        csvEscape(row.email),
        csvEscape(row.productDetails),
        row.quantity,
        row.subtotal,
        row.gst,
        row.discount,
        row.deliveryCharge,
        row.walletUsed,
        row.finalAmount,
        csvEscape(row.paymentStatus),
        csvEscape(row.orderStatus),
      ].join(",")
    )
  }

  return lines.join("\r\n")
}

export async function GET(req: NextRequest) {
  const session = await getProductManagerSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  if (!canAccessPMApiPath(session.roles, "/api/product-manager/sales-report")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const { searchParams } = req.nextUrl
    const rawPeriod = (searchParams.get("period") || "monthly").toLowerCase()
    const period: SalesPeriod =
      rawPeriod === "daily" ||
      rawPeriod === "weekly" ||
      rawPeriod === "monthly" ||
      rawPeriod === "yearly" ||
      rawPeriod === "custom"
        ? rawPeriod
        : "monthly"

    const offset = Number(searchParams.get("offset") || "0") || 0
    const startDate = searchParams.get("startDate") || undefined
    const endDate = searchParams.get("endDate") || undefined
    const search = searchParams.get("search") || ""
    const paymentStatus = searchParams.get("paymentStatus") || "all"
    const orderStatus = searchParams.get("orderStatus") || "all"
    const sortBy = searchParams.get("sortBy") === "amount" ? "amount" : "date"
    const sortDir = searchParams.get("sortDir") === "asc" ? "asc" : "desc"
    const page = Math.max(1, Number(searchParams.get("page") || "1") || 1)
    const limit = Math.max(1, Math.min(100, Number(searchParams.get("limit") || "15") || 15))
    const format = (searchParams.get("format") || "json").toLowerCase()

    const resolved = resolveSalesDateRange({ period, offset, startDate, endDate })
    if (!resolved.ok) {
      return NextResponse.json({ error: resolved.error }, { status: 400 })
    }

    const report = await generateSalesReport({
      range: resolved.range,
      search,
      paymentStatus,
      orderStatus,
      sortBy,
      sortDir,
      page,
      limit,
      exportAllRows: format === "csv",
    })

    if (format === "csv") {
      const csv = buildCsvReport(report)
      const filename = `claspo-sales-report-${report.range.startIstDate}-to-${report.range.endIstDate}.csv`
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        },
      })
    }

    return NextResponse.json(report)
  } catch (err) {
    console.error("[Sales Report GET Error]", err)
    return NextResponse.json({ error: "Failed to generate sales report." }, { status: 500 })
  }
}
