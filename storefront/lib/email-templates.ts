/**
 * @file lib/email-templates.ts
 * @description Branded CLASPO (#d40027) inline HTML email templates for:
 *  1. Customer Shipment / Order Status Updates
 *  2. Vendor Purchase Order Requests
 *  3. Owner Low-Stock Restock Alerts
 */

export function escapeEmailHtml(str: unknown): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;")
}

const BRAND_RED = "#d40027"
const DARK_SLATE = "#17191c"
const BORDER_LIGHT = "#e5e7eb"
const SURFACE_GRAY = "#f8f9fa"

const SHIPMENT_STEPS = [
  "Confirmed",
  "Packed",
  "Shipped",
  "In transit",
  "Out for delivery",
  "Delivered",
] as const

export function mapOrderStatusToStepIndex(status: string): number {
  const s = (status || "").trim().toLowerCase()
  if (s === "delivered" || s === "collected by customer") return 5
  if (s === "out for delivery") return 4
  if (s === "in transit" || s === "in_transit") return 3
  if (s === "shipped" || s === "shipping" || s === "ready to ship") return 2
  if (s === "packed" || s === "packing") return 1
  return 0
}

function renderClaspoShell({
  topRightLabel,
  topLeftLabel,
  bodyHtml,
  footerTag,
}: {
  topLeftLabel: string
  topRightLabel: string
  bodyHtml: string
  footerTag: string
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CLASPO</title>
</head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;color:${DARK_SLATE};">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:28px 12px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid ${BORDER_LIGHT};">
          <!-- Brand Header -->
          <tr>
            <td style="background:${BRAND_RED};padding:18px 28px;text-align:center;">
              <span style="color:#ffffff;font-size:22px;font-weight:900;letter-spacing:0.14em;">CLASPO<sup style="font-size:10px;font-weight:700;">&trade;</sup></span>
            </td>
          </tr>
          <!-- Meta Strip -->
          <tr>
            <td style="padding:12px 28px;background:#ffffff;border-bottom:1px solid #f1f5f9;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;">${escapeEmailHtml(topLeftLabel)}</td>
                  <td align="right" style="font-size:11px;font-weight:700;letter-spacing:0.05em;color:#334155;">${escapeEmailHtml(topRightLabel)}</td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:26px 28px 28px;">
              ${bodyHtml}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background:${DARK_SLATE};padding:14px 28px;text-align:center;color:#e2e8f0;font-size:12px;">
              <strong style="letter-spacing:0.08em;">CLASPO</strong> &nbsp;/&nbsp; ${footerTag}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

export interface ParsedOrderEmailItem {
  name: string
  imageUrl?: string
  quantity: number
  packLabel?: string
  colorName?: string
  price?: number
}

function parseOrderItemsForEmail(
  rawSource?: string,
  fallbackName?: string,
  fallbackImageUrl?: string
): ParsedOrderEmailItem[] {
  const candidates = [rawSource, fallbackName].filter(
    (v): v is string => typeof v === "string" && v.trim().length > 0
  )

  for (const candidate of candidates) {
    const trimmed = candidate.trim()
    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed)
        const arr = Array.isArray(parsed) ? parsed : [parsed]
        const items: ParsedOrderEmailItem[] = arr
          .filter((item) => item && typeof item === "object")
          .map((item: Record<string, unknown>) => {
            const qtyRaw = Number(item.quantity ?? item.qty ?? 1)
            const quantity = Number.isFinite(qtyRaw) && qtyRaw > 0 ? qtyRaw : 1
            const priceRaw = Number(
              item.effectivePrice ?? item.discountPrice ?? item.regularPrice ?? item.price ?? item.grossAmount
            )
            return {
              name: String(item.name || item.productName || item.title || fallbackName || "CLASPO Product"),
              imageUrl: typeof item.imageUrl === "string" && item.imageUrl.trim() ? item.imageUrl.trim() : fallbackImageUrl,
              quantity,
              packLabel: typeof item.packLabel === "string" && item.packLabel.trim() ? item.packLabel.trim() : undefined,
              colorName: typeof item.colorName === "string" && item.colorName.trim() ? item.colorName.trim() : undefined,
              price: Number.isFinite(priceRaw) && priceRaw > 0 ? priceRaw : undefined,
            }
          })
        if (items.length > 0) return items
      } catch {
        // Fall through to plain-text fallback
      }
    }
  }

  return [
    {
      name: (fallbackName || "CLASPO Order").trim(),
      imageUrl: fallbackImageUrl,
      quantity: 1,
    },
  ]
}

function formatEmailDateTime(value?: string | Date | null, includeTime = true): string {
  if (!value) return ""
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return typeof value === "string" ? value : ""
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(includeTime ? { hour: "2-digit", minute: "2-digit", hour12: true } : {}),
    timeZone: "Asia/Kolkata",
  }).format(d)
}

function formatEmailInr(amount?: number | string | null): string {
  if (amount === undefined || amount === null || amount === "") return ""
  const num = Number(amount)
  if (!Number.isFinite(num)) return ""
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num)
}

const CLASPO_WHITE_LOGO_URL =
  "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436423/claspo/brand/claspo-latest-logo-white_288f4bc9.png"

function buildCollectedByCustomerEmailHtml(params: {
  customerName: string
  orderId: string
  productName: string
  imageUrl?: string
  itemsRaw?: string
  orderDate?: string
  collectedAt?: string
  paymentStatus?: string
  paymentMethod?: string
  totalAmount?: number | string
  courierName?: string
  comments?: string
  trackUrl: string
  storeUrl: string
}): string {
  const items = parseOrderItemsForEmail(params.itemsRaw, params.productName, params.imageUrl)
  const formattedOrderDate = formatEmailDateTime(params.orderDate, false)
  const formattedCollectedAt =
    formatEmailDateTime(params.collectedAt, true) || formatEmailDateTime(new Date(), true)
  const formattedAmount = formatEmailInr(params.totalAmount)
  const paymentStatusText = params.paymentStatus?.trim() || "Confirmed"

  const itemsRowsHtml = items
    .map((item, idx) => {
      const metaParts = [item.packLabel, item.colorName].filter(Boolean)
      const borderTop = idx > 0 ? `border-top:1px solid #e5e7eb;padding-top:12px;margin-top:12px;` : ""
      const itemImageHtml = item.imageUrl
        ? `<td width="72" valign="top" style="padding-right:14px;">
            <img src="${escapeEmailHtml(item.imageUrl)}" alt="${escapeEmailHtml(item.name)}" width="64" height="64" style="display:block;width:64px;height:64px;object-fit:cover;border-radius:8px;border:1px solid #e5e7eb;background:#ffffff;" />
          </td>`
        : `<td width="72" valign="top" style="padding-right:14px;">
            <table width="64" height="64" cellpadding="0" cellspacing="0" style="width:64px;height:64px;border-radius:8px;border:1px solid #e5e7eb;background:#f1f5f9;">
              <tr>
                <td align="center" valign="middle" style="font-size:18px;font-weight:800;color:#64748b;">C</td>
              </tr>
            </table>
          </td>`

      return `<table width="100%" cellpadding="0" cellspacing="0" style="${borderTop}">
        <tr>
          ${itemImageHtml}
          <td valign="middle">
            <div style="font-size:14.5px;font-weight:700;color:${DARK_SLATE};line-height:1.35;">${escapeEmailHtml(item.name)}</div>
            ${
              metaParts.length > 0
                ? `<div style="font-size:12.5px;color:#64748b;margin-top:3px;">${escapeEmailHtml(metaParts.join(" · "))}</div>`
                : ""
            }
            <div style="font-size:12.5px;color:#334155;margin-top:4px;font-weight:600;">Quantity: ${item.quantity}${
              item.price ? ` &nbsp;|&nbsp; ${escapeEmailHtml(formatEmailInr(item.price))}` : ""
            }</div>
          </td>
        </tr>
      </table>`
    })
    .join("")

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Your Order Has Been Collected! — CLASPO</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f4f6;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;color:${DARK_SLATE};-webkit-font-smoothing:antialiased;">
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#f3f4f6;padding:24px 12px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" role="presentation" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:14px;overflow:hidden;border:1px solid ${BORDER_LIGHT};">
          <!-- Brand Header -->
          <tr>
            <td align="center" style="background-color:${BRAND_RED};padding:22px 24px;">
              <a href="${escapeEmailHtml(params.storeUrl)}" style="text-decoration:none;display:inline-block;">
                <img src="${CLASPO_WHITE_LOGO_URL}" alt="CLASPO" height="30" style="display:block;height:30px;width:auto;border:0;color:#ffffff;font-size:20px;font-weight:900;letter-spacing:0.12em;" />
              </a>
            </td>
          </tr>

          <!-- Hero Greeting & Collection Badge -->
          <tr>
            <td style="padding:28px 28px 20px;text-align:center;border-bottom:1px solid #f1f5f9;">
              <table cellpadding="0" cellspacing="0" role="presentation" style="margin:0 auto 14px;">
                <tr>
                  <td style="background-color:#ecfdf5;border:1px solid #a7f3d0;border-radius:999px;padding:6px 14px;font-size:12px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;color:#047857;">
                    &#10003;&nbsp; Collected by Customer
                  </td>
                </tr>
              </table>
              <h1 style="margin:0 0 10px;font-size:24px;line-height:1.25;font-weight:900;color:${DARK_SLATE};">
                Your Order Has Been Collected!
              </h1>
              <p style="margin:0;font-size:14.5px;line-height:1.6;color:#475569;">
                Hi ${escapeEmailHtml(params.customerName)}, thank you for shopping with CLASPO. Your order <strong style="color:${DARK_SLATE};">${escapeEmailHtml(params.orderId)}</strong> has been collected and marked complete.
              </p>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding:24px 28px 28px;">
              <!-- Collection Confirmation Box -->
              <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;margin-bottom:20px;">
                <tr>
                  <td style="padding:14px 16px;">
                    <div style="font-size:11px;font-weight:800;letter-spacing:0.07em;text-transform:uppercase;color:#047857;margin-bottom:4px;">
                      Collection Confirmation
                    </div>
                    <div style="font-size:13.5px;color:#14532d;line-height:1.5;">
                      Collected on <strong>${escapeEmailHtml(formattedCollectedAt)}</strong>${
                        params.courierName ? ` via <strong>${escapeEmailHtml(params.courierName)}</strong>` : ""
                      }.
                    </div>
                    ${
                      params.comments
                        ? `<div style="font-size:12.5px;color:#166534;margin-top:6px;">Note: ${escapeEmailHtml(params.comments)}</div>`
                        : ""
                    }
                  </td>
                </tr>
              </table>

              <!-- Order Summary Details -->
              <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#ffffff;border:1px solid ${BORDER_LIGHT};border-radius:10px;margin-bottom:20px;">
                <tr>
                  <td style="padding:14px 16px;border-bottom:1px solid #f1f5f9;background-color:${SURFACE_GRAY};">
                    <span style="font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;">
                      Order Information
                    </span>
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 16px;">
                    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="font-size:13.5px;">
                      <tr>
                        <td style="padding:5px 0;color:#64748b;">Order ID</td>
                        <td align="right" style="padding:5px 0;font-weight:700;font-family:monospace;color:${DARK_SLATE};">${escapeEmailHtml(params.orderId)}</td>
                      </tr>
                      <tr>
                        <td style="padding:5px 0;color:#64748b;">Customer Name</td>
                        <td align="right" style="padding:5px 0;font-weight:600;color:${DARK_SLATE};">${escapeEmailHtml(params.customerName)}</td>
                      </tr>
                      ${
                        formattedOrderDate
                          ? `<tr>
                              <td style="padding:5px 0;color:#64748b;">Order Date</td>
                              <td align="right" style="padding:5px 0;font-weight:600;color:${DARK_SLATE};">${escapeEmailHtml(formattedOrderDate)}</td>
                            </tr>`
                          : ""
                      }
                      <tr>
                        <td style="padding:5px 0;color:#64748b;">Payment Status</td>
                        <td align="right" style="padding:5px 0;font-weight:700;color:#047857;">${escapeEmailHtml(paymentStatusText)}${
                          params.paymentMethod ? ` (${escapeEmailHtml(params.paymentMethod)})` : ""
                        }</td>
                      </tr>
                      ${
                        formattedAmount
                          ? `<tr>
                              <td style="padding:5px 0;color:#64748b;">Order Amount</td>
                              <td align="right" style="padding:5px 0;font-weight:800;color:${DARK_SLATE};">${escapeEmailHtml(formattedAmount)}</td>
                            </tr>`
                          : ""
                      }
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Items Collected -->
              <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color:${SURFACE_GRAY};border:1px solid ${BORDER_LIGHT};border-radius:10px;margin-bottom:22px;">
                <tr>
                  <td style="padding:12px 16px;border-bottom:1px solid ${BORDER_LIGHT};">
                    <span style="font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;">
                      Items Collected
                    </span>
                  </td>
                </tr>
                <tr>
                  <td style="padding:14px 16px;">
                    ${itemsRowsHtml}
                  </td>
                </tr>
              </table>

              <!-- CTA -->
              <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
                <tr>
                  <td align="center" style="padding:4px 0 8px;">
                    <a href="${escapeEmailHtml(params.trackUrl)}" style="display:inline-block;padding:12px 28px;background-color:${BRAND_RED};color:#ffffff;text-decoration:none;border-radius:8px;font-weight:800;font-size:14px;">
                      View Order Details &rarr;
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:${DARK_SLATE};padding:22px 28px;text-align:center;color:#cbd5e1;font-size:12.5px;line-height:1.6;">
              <div style="color:#ffffff;font-weight:700;font-size:13px;margin-bottom:6px;">
                Thank you for choosing CLASPO! We hope you enjoy your purchase.
              </div>
              <div style="margin-bottom:10px;color:#94a3b8;">
                Need help? Contact us at
                <a href="mailto:support@claspo.store" style="color:#ffffff;text-decoration:underline;">support@claspo.store</a>
                &nbsp;|&nbsp;
                <a href="tel:+916351854283" style="color:#ffffff;text-decoration:none;">+91 6351854283</a>
              </div>
              <div style="margin-bottom:10px;">
                <a href="https://www.instagram.com/claspo.store/" style="color:#e2e8f0;text-decoration:none;margin:0 8px;font-weight:600;">Instagram</a>
                &middot;
                <a href="https://wa.me/916351854283" style="color:#e2e8f0;text-decoration:none;margin:0 8px;font-weight:600;">WhatsApp</a>
                &middot;
                <a href="https://www.facebook.com/p/Claspostore-61586667457643/" style="color:#e2e8f0;text-decoration:none;margin:0 8px;font-weight:600;">Facebook</a>
                &middot;
                <a href="https://www.linkedin.com/company/claspostore/" style="color:#e2e8f0;text-decoration:none;margin:0 8px;font-weight:600;">LinkedIn</a>
              </div>
              <div style="font-size:11px;color:#64748b;">
                &copy; ${new Date().getFullYear()} CLASPO. All rights reserved. &nbsp;|&nbsp;
                <a href="${escapeEmailHtml(params.storeUrl)}" style="color:#94a3b8;text-decoration:none;">claspo.store</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

export function buildCustomerShipmentEmailHtml(params: {
  customerName: string
  orderId: string
  status: string
  productName: string
  productSubtitle?: string
  imageUrl?: string
  itemsRaw?: string
  orderDate?: string
  collectedAt?: string
  paymentStatus?: string
  paymentMethod?: string
  totalAmount?: number | string
  courierName?: string
  awbNumber?: string
  expectedDelivery?: string
  comments?: string
  trackUrl: string
  storeUrl: string
}): string {
  if ((params.status || "").trim().toLowerCase() === "collected by customer") {
    return buildCollectedByCustomerEmailHtml(params)
  }

  const activeIdx = mapOrderStatusToStepIndex(params.status)
  const isCancelled = /cancel|reject/i.test(params.status)

  const progressHtml = isCancelled
    ? `<div style="margin:16px 0;padding:10px 14px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;font-size:13px;font-weight:700;">Status: ${escapeEmailHtml(params.status)}</div>`
    : `<table width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 20px;">
        <tr>
          ${SHIPMENT_STEPS.map((label, idx) => {
            const done = idx <= activeIdx
            const barColor = done ? BRAND_RED : "#e2e8f0"
            const textColor = done ? BRAND_RED : "#94a3b8"
            const fw = idx === activeIdx ? "800" : "600"
            return `<td width="16.6%" valign="top" style="padding:0 2px;">
              <div style="height:4px;border-radius:999px;background:${barColor};margin-bottom:6px;"></div>
              <div style="font-size:10px;line-height:1.25;font-weight:${fw};color:${textColor};text-align:center;">${label}</div>
            </td>`
          }).join("")}
        </tr>
      </table>`

  const headline =
    activeIdx === 5
      ? "Your order has been delivered."
      : activeIdx >= 2
      ? "Your parcel is on the way."
      : activeIdx === 1
      ? "Your order is packed & ready."
      : "Your order is confirmed."

  const introLine =
    activeIdx >= 2 && params.courierName
      ? `Hi ${escapeEmailHtml(params.customerName)}, <strong>${escapeEmailHtml(params.courierName)}</strong> has your parcel${params.expectedDelivery ? ` — expect it by <strong>${escapeEmailHtml(params.expectedDelivery)}</strong>` : ""}. Use your order number and checkout email to follow its journey.`
      : `Hi ${escapeEmailHtml(params.customerName)}, your order <strong>${escapeEmailHtml(params.orderId)}</strong> is currently <strong>${escapeEmailHtml(params.status)}</strong>.`

  const imgBlock = params.imageUrl
    ? `<td width="72" valign="top" style="padding-right:14px;">
        <img src="${escapeEmailHtml(params.imageUrl)}" alt="${escapeEmailHtml(params.productName)}" width="68" height="68" style="display:block;width:68px;height:68px;object-fit:cover;border-radius:8px;border:1px solid ${BORDER_LIGHT};" />
      </td>`
    : ""

  const bodyHtml = `
    <h1 style="margin:0 0 8px;font-size:24px;line-height:1.2;font-weight:900;color:${DARK_SLATE};">${headline}</h1>
    ${progressHtml}
    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#334155;">${introLine}</p>

    <div style="background:${SURFACE_GRAY};border:1px solid ${BORDER_LIGHT};border-radius:12px;padding:16px;margin-bottom:20px;">
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          ${imgBlock}
          <td valign="middle">
            <div style="font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;margin-bottom:4px;">In Your Parcel</div>
            <div style="font-size:15px;font-weight:800;color:${DARK_SLATE};">${escapeEmailHtml(params.productName)}</div>
            ${params.productSubtitle ? `<div style="font-size:12.5px;color:#64748b;margin-top:2px;">${escapeEmailHtml(params.productSubtitle)}</div>` : ""}
          </td>
        </tr>
      </table>

      <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;border-top:1px solid ${BORDER_LIGHT};padding-top:12px;font-size:13px;">
        <tr>
          <td style="padding:4px 0;color:#64748b;">Courier</td>
          <td align="right" style="padding:4px 0;font-weight:700;color:${DARK_SLATE};">${escapeEmailHtml(params.courierName || "CLASPO Dispatch")}</td>
        </tr>
        ${
          params.awbNumber
            ? `<tr>
                <td style="padding:4px 0;color:#64748b;">AWB / Tracking</td>
                <td align="right" style="padding:4px 0;font-weight:700;font-family:monospace;color:${DARK_SLATE};">${escapeEmailHtml(params.awbNumber)}</td>
              </tr>`
            : ""
        }
        ${
          params.expectedDelivery
            ? `<tr>
                <td style="padding:4px 0;color:#64748b;">Expected by</td>
                <td align="right" style="padding:4px 0;font-weight:700;color:${DARK_SLATE};">${escapeEmailHtml(params.expectedDelivery)}</td>
              </tr>`
            : ""
        }
      </table>
    </div>

    ${
      params.comments
        ? `<div style="margin:0 0 18px;padding:12px 14px;border-left:3px solid ${BRAND_RED};background:#fff5f6;border-radius:6px;font-size:13px;color:#334155;">${escapeEmailHtml(params.comments)}</div>`
        : ""
    }

    <div style="text-align:center;margin:22px 0;">
      <a href="${escapeEmailHtml(params.trackUrl)}" style="display:inline-block;padding:12px 28px;background:${BRAND_RED};color:#ffffff;text-decoration:none;border-radius:8px;font-weight:800;font-size:14px;">
        Track your order &rarr;
      </a>
    </div>

    <div style="margin-top:20px;padding:14px 16px;border-radius:10px;background:#faf5ff;border:1px solid #ede9fe;">
      <div style="font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#7e22ce;margin-bottom:4px;">CLASPO / Care Notes</div>
      <div style="font-size:13px;color:#334155;line-height:1.5;">Need help with setup, warranty registration, or delivery? Visit <a href="${escapeEmailHtml(params.storeUrl)}/cubeofclarity" style="color:${BRAND_RED};font-weight:700;text-decoration:none;">claspo.store/cubeofclarity</a> or reply to this email.</div>
    </div>
  `

  return renderClaspoShell({
    topLeftLabel: params.status || "SHIPPING",
    topRightLabel: params.orderId,
    bodyHtml,
    footerTag: `<a href="mailto:support@claspo.store" style="color:#ffffff;text-decoration:none;">support@claspo.store</a>`,
  })
}

export function buildVendorPurchaseOrderEmailHtml(params: {
  poId: string
  vendorName: string
  sku: string
  productName: string
  productMeta?: string
  imageUrl?: string
  quantity: number
  warehouse: string
  replyBy: string
  notes?: string
  procurementEmail: string
}): string {
  const imgBlock = params.imageUrl
    ? `<td width="72" valign="top" style="padding-right:14px;">
        <img src="${escapeEmailHtml(params.imageUrl)}" alt="${escapeEmailHtml(params.productName)}" width="68" height="68" style="display:block;width:68px;height:68px;object-fit:cover;border-radius:8px;border:1px solid ${BORDER_LIGHT};" />
      </td>`
    : ""

  const replySubject = encodeURIComponent(`PO Confirmation: ${params.poId} (${params.sku || params.productName})`)
  const replyHref = `mailto:${params.procurementEmail}?subject=${replySubject}`

  const bodyHtml = `
    <div style="font-size:10px;font-weight:800;letter-spacing:0.09em;text-transform:uppercase;color:${BRAND_RED};margin-bottom:6px;">Procurement / Purchase Order</div>
    <h1 style="margin:0 0 12px;font-size:26px;line-height:1.2;font-weight:900;color:${DARK_SLATE};">Confirm this order.</h1>
    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#334155;">
      Hello <strong>${escapeEmailHtml(params.vendorName)}</strong> team, please confirm the quantity, agreed unit price, and earliest dispatch date${params.replyBy ? ` by <strong>${escapeEmailHtml(params.replyBy)}</strong>` : ""}. Flag any shortage before accepting the order.
    </p>

    <div style="background:${SURFACE_GRAY};border:1px solid ${BORDER_LIGHT};border-radius:12px;padding:16px;margin-bottom:18px;">
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          ${imgBlock}
          <td valign="middle">
            ${params.sku ? `<div style="font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:${BRAND_RED};margin-bottom:4px;">SKU &nbsp; ${escapeEmailHtml(params.sku)}</div>` : ""}
            <div style="font-size:15px;font-weight:800;color:${DARK_SLATE};">${escapeEmailHtml(params.productName)}</div>
            <div style="font-size:12.5px;color:#475569;margin-top:3px;">
              ${params.productMeta ? `${escapeEmailHtml(params.productMeta)} &middot; ` : ""}<strong>Qty ${params.quantity}</strong>
            </div>
          </td>
        </tr>
      </table>

      <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;border-top:1px solid ${BORDER_LIGHT};padding-top:12px;font-size:13px;">
        <tr>
          <td style="padding:4px 0;color:#64748b;">Ship to</td>
          <td align="right" style="padding:4px 0;font-weight:700;color:${DARK_SLATE};">${escapeEmailHtml(params.warehouse)}</td>
        </tr>
        ${
          params.replyBy
            ? `<tr>
                <td style="padding:4px 0;color:#64748b;">Reply by</td>
                <td align="right" style="padding:4px 0;font-weight:700;color:${DARK_SLATE};">${escapeEmailHtml(params.replyBy)}</td>
              </tr>`
            : ""
        }
      </table>
    </div>

    ${
      params.notes
        ? `<p style="margin:0 0 16px;font-size:13px;color:#475569;line-height:1.5;"><strong>Notes:</strong> ${escapeEmailHtml(params.notes)}</p>`
        : ""
    }

    <div style="font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;margin-bottom:6px;">Include in your reply</div>
    <p style="margin:0 0 22px;font-size:13px;color:${DARK_SLATE};">Available quantity &middot; Unit price &middot; Dispatch date</p>

    <div style="text-align:center;">
      <a href="${escapeEmailHtml(replyHref)}" style="display:inline-block;padding:12px 28px;background:${BRAND_RED};color:#ffffff;text-decoration:none;border-radius:8px;font-weight:800;font-size:14px;">
        Reply to procurement &rarr;
      </a>
    </div>
  `

  return renderClaspoShell({
    topLeftLabel: "SUPPLIER DESK",
    topRightLabel: params.poId,
    bodyHtml,
    footerTag: "Procurement",
  })
}

export function buildOwnerLowStockEmailHtml(params: {
  ownerName: string
  sku: string
  productName: string
  productMeta?: string
  imageUrl?: string
  unitsLeft: number
  reorderPoint: number
  warehouse: string
  procurementUrl: string
}): string {
  const imgBlock = params.imageUrl
    ? `<td width="72" valign="top" style="padding-right:14px;">
        <img src="${escapeEmailHtml(params.imageUrl)}" alt="${escapeEmailHtml(params.productName)}" width="68" height="68" style="display:block;width:68px;height:68px;object-fit:cover;border-radius:8px;border:1px solid ${BORDER_LIGHT};" />
      </td>`
    : ""

  const bodyHtml = `
    <div style="font-size:10px;font-weight:800;letter-spacing:0.09em;text-transform:uppercase;color:${BRAND_RED};margin-bottom:6px;">Action Required &middot; Low Stock</div>
    <h1 style="margin:0 0 16px;font-size:26px;line-height:1.2;font-weight:900;color:${DARK_SLATE};">Time to restock?</h1>

    <table width="100%" cellpadding="0" cellspacing="0" style="background:${DARK_SLATE};border-radius:10px;padding:16px 20px;margin-bottom:18px;">
      <tr>
        <td width="50%">
          <div style="font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#94a3b8;">Units Left</div>
          <div style="font-size:26px;font-weight:900;color:#ffffff;margin-top:4px;">${params.unitsLeft}</div>
        </td>
        <td width="50%">
          <div style="font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#94a3b8;">Reorder Point</div>
          <div style="font-size:26px;font-weight:900;color:#ffffff;margin-top:4px;">${params.reorderPoint}</div>
        </td>
      </tr>
    </table>

    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#334155;">
      Hi <strong>${escapeEmailHtml(params.ownerName)}</strong>, only <strong>${params.unitsLeft} units</strong> remain at the ${escapeEmailHtml(params.warehouse)}. Check pending purchases and committed orders before approving a reorder.
    </p>

    <div style="background:${SURFACE_GRAY};border:1px solid ${BORDER_LIGHT};border-radius:12px;padding:16px;margin-bottom:22px;">
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          ${imgBlock}
          <td valign="middle">
            ${params.sku ? `<div style="font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:${BRAND_RED};margin-bottom:4px;">SKU &nbsp; ${escapeEmailHtml(params.sku)}</div>` : ""}
            <div style="font-size:15px;font-weight:800;color:${DARK_SLATE};">${escapeEmailHtml(params.productName)}</div>
            ${params.productMeta ? `<div style="font-size:12.5px;color:#64748b;margin-top:2px;">${escapeEmailHtml(params.productMeta)}</div>` : ""}
          </td>
        </tr>
      </table>
      <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;border-top:1px solid ${BORDER_LIGHT};padding-top:12px;font-size:13px;">
        <tr>
          <td style="color:#64748b;">Warehouse</td>
          <td align="right" style="font-weight:700;color:${DARK_SLATE};">${escapeEmailHtml(params.warehouse)}</td>
        </tr>
      </table>
    </div>

    <div style="text-align:center;">
      <a href="${escapeEmailHtml(params.procurementUrl)}" style="display:inline-block;padding:12px 28px;background:${BRAND_RED};color:#ffffff;text-decoration:none;border-radius:8px;font-weight:800;font-size:14px;">
        Open procurement &rarr;
      </a>
    </div>
  `

  return renderClaspoShell({
    topLeftLabel: "OWNER DECISION",
    topRightLabel: params.sku || "LOW-STOCK",
    bodyHtml,
    footerTag: "Stock alert",
  })
}
