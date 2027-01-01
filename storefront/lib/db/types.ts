/**
 * @file lib/db/types.ts
 * @description Shared domain types, constants, and pure helpers for CLASPO PostgreSQL data layer.
 */

export type { Category } from "@/lib/categories"
export { DEFAULT_CLASPO_CATEGORIES, DEFAULT_CATEGORY_NAMES } from "@/lib/categories"

export type EmailVerificationStatus = "Pending" | "Verified" | "Expired" | "Consumed"

export interface EmailVerificationRecord {
  rowIndex?: number
  verificationId: string
  email: string
  otpHash: string
  attempts: number
  maxAttempts: number
  status: EmailVerificationStatus
  lastSentAt: string
  expiresAt: string
  verifiedAt: string
  createdAt: string
}

export type PmNotificationType =
  | "ORDER_PLACED"
  | "CANCELLATION_REQUESTED"
  | "ORDER_CANCELLED"
  | "ADMIN_ALERT"
  | "ORDER_ALERT"
  | "SYSTEM_ALERT"

export interface PmNotificationRecord {
  rowIndex?: number
  notificationId: string
  type: PmNotificationType
  title: string
  message: string
  orderId: string
  customerName: string
  isRead: boolean
  createdAt: string
  readAt: string
}

export interface User {
  rowIndex?: number
  userId: string
  fullName: string
  username: string
  phoneNumber: string
  email: string
  passwordHash: string
  provider: "credentials" | "google"
  profileImage: string
  emailVerified: string
  createdAt: string
  updatedAt: string
}

export type Customer = User

export interface ProductManager {
  rowIndex?: number
  managerId: string
  email: string
  passwordHash: string
  role: string
  isActive: boolean
  tokenVersion: number
  lastLoginAt: string
  createdAt: string
  updatedAt: string
}

export interface Order {
  rowIndex?: number
  orderId: string
  userId: string
  orderNumber: string
  customerName: string
  email: string
  phoneNumber: string
  shippingAddress: string
  items: string
  product: string
  subtotal: number
  shippingCharge: number
  discount: number
  totalAmount: number
  amount: number
  paymentMethod: string
  paymentStatus: string
  orderStatus: string
  status: string
  transactionId: string
  createdAt: string
  updatedAt: string
  comments?: string
  updatedBy?: string
  acceptedAt?: string
  rejectedAt?: string
  rejectionReason?: string
  packingAt?: string
  readyToShipAt?: string
  shippingAt?: string
  collectedAt?: string
  lastStatusUpdatedAt?: string
  lastStatusUpdatedBy?: string
  deliveryPincode?: string
  deliveryLatitude?: number | null
  deliveryLongitude?: number | null
  shippingProvider?: string
  shipmentActualWeight?: number
  shipmentChargeableWeight?: number
  shipmentDimensions?: string
  shippingCalculationDate?: string
  shipmentId?: string
  awbNumber?: string
  courierName?: string
  shipmentStatus?: string
  bookingStatus?: string
  bookingDate?: string
  pickupDate?: string
  deliveryDate?: string
  lastTrackingEvent?: string
  lastTrackingUpdate?: string
  trackingUrl?: string
  bookingError?: string
  cancellationStatus?: string
  cancellationReason?: string
  cancellationDate?: string
  invoiceNumber?: string
  invoiceDate?: string
  billingAddress?: string
  invoiceSnapshot?: string
  customerGstin?: string
  couponCode?: string
  couponDiscountPercent?: number
  couponDiscountAmount?: number
  refundStatus?: string
  refundMethod?: string
  refundAmount?: number
  refundTransactionId?: string
  refundDate?: string
  refundedBy?: string
  refundError?: string
  cancelledBy?: string
  refundId?: string
  refundUpiId?: string
  refundInitiatedAt?: string
  refundEmailStatus?: string
}

export interface CouponRecord {
  rowIndex?: number
  couponId: string
  couponCode: string
  discountPercentage: number
  validFrom: string
  validTill: string
  bannerImageUrl: string
  bannerImagePublicId: string
  isPublished: boolean
  isEnabled: boolean
  createdAt: string
  updatedAt: string
  distributionType: "Public" | "Personal"
  maxRecipients: number
}

export interface CouponRecipientRecord {
  rowIndex?: number
  recipientId: string
  couponId: string
  couponCode: string
  customerEmail: string
  emailStatus: "Pending" | "Sent" | "Failed"
  sentAt: string
  redemptionStatus: "Unused" | "Redeemed"
  orderId: string
  redeemedAt: string
  createdAt: string
}

export interface CouponRedemptionRecord {
  rowIndex?: number
  redemptionId: string
  couponId: string
  couponCode: string
  customerEmail: string
  orderId: string
  discountPercentage: number
  discountAmount: number
  redemptionStatus: "Reserved" | "Used" | "Released"
  createdAt: string
  confirmedAt: string
}

export interface ShipmentEventRecord {
  rowIndex?: number
  eventId: string
  orderId: string
  awbNumber: string
  eventStatus: string
  eventType: string
  eventLocation: string
  instructions: string
  eventTimestamp: string
  source: string
  createdAt: string
}

export interface OrderStatusHistoryItem {
  rowIndex?: number
  historyId: string
  orderId: string
  previousStatus: string
  newStatus: string
  changedAt: string
  changedBy: string
  remarks?: string
}

export interface UserActivityRecord {
  rowIndex?: number
  activityId: string
  userId: string
  customerEmail?: string
  customerName?: string
  activityType: string
  action?: string
  productId?: string
  productName?: string
  variant?: string
  quantity?: number
  orderId?: string
  paymentRef?: string
  sessionId?: string
  description: string
  createdAt: string
}

export interface PasswordResetRecord {
  rowIndex?: number
  resetId: string
  userId: string
  email: string
  tokenHash: string
  expiresAt: string
  used: string
  createdAt: string
}

export interface ProductMediaItem {
  id?: string
  url: string
  publicId?: string
  width?: number
  height?: number
  isPrimary?: boolean
}

export interface ProductVideoItem {
  id?: string
  url: string
  publicId?: string
  thumbnail?: string
  duration?: number
  title?: string
}

export interface ProductReviewItem {
  id: string
  productId?: string
  customerId?: string
  reviewerName: string
  reviewerEmail?: string
  orderId?: string
  verified?: boolean
  title: string
  description: string
  rating: number
  createdAt?: string
}

export interface ProductHowToStep {
  id: string
  stepNumber: number
  title?: string
  instruction: string
}

export interface ProductColorVariant {
  id: string
  name: string
  hex: string
  available: boolean
  activeStock?: number | null
  stock?: number | null
}

export interface ProductPackOption {
  id: string
  quantity: number
  label: string
  status?: "Active" | "Inactive"
  price: number
  discountPrice?: number | null
  grossAmount?: number | null
  discountAmount?: number | null
  discountPercent?: number | null
  taxableValue?: number | null
  gstRate?: number | null
  gstAmount?: number | null
  cess?: number | null
  available: boolean
  activeStock?: number | null
  stock?: number | null
  length?: number | null
  width?: number | null
  height?: number | null
  actualWeight?: number | null
  weightUnit?: "g" | "kg" | null
}

export interface ProductEditorialBanner {
  imageUrl?: string
  eyebrow?: string
  headline?: string
  ctaLabel?: string
  ctaHref?: string
  bgColor?: string
  textColor?: string
}

export interface ProductDeepDiveCard {
  imageUrl: string
  caption: string
}

export interface ProductDeepDive {
  title?: string
  body?: string
  cards?: ProductDeepDiveCard[]
}

export interface ProductSocialReel {
  preview: string
  video: string
  poster?: string
  label?: string
}

export interface ProductFeatureHighlight {
  icon: string
  text: string
}

export interface Product {
  rowIndex?: number
  id: string
  productId?: string
  name: string
  productName?: string
  slug?: string
  handle: string
  sku?: string
  partNumber?: string
  category: string
  shortDescription?: string
  description: string
  features?: string
  overview?: string
  specifications?: string
  featureHighlights?: ProductFeatureHighlight[]
  price: number
  discountPrice?: number | null
  activeStock?: number
  stock?: number
  inStock: boolean
  imageUrl: string
  primaryImage?: string
  additionalImages?: ProductMediaItem[]
  primaryVideo?: string
  additionalVideos?: ProductVideoItem[]
  reviews?: ProductReviewItem[]
  howToUse?: ProductHowToStep[]
  colors?: ProductColorVariant[]
  packOptions?: ProductPackOption[]
  editorialBanner?: ProductEditorialBanner | null
  deepDive?: ProductDeepDive | null
  socialReels?: ProductSocialReel[]
  relatedProductIds?: string[]
  averageRating?: number
  reviewCount?: number
  status?: "Active" | "Inactive" | string
  createdAt?: string
  updatedAt?: string
  length?: number
  width?: number
  height?: number
  actualWeight?: number
  weightUnit?: "g" | "kg" | string
  hsn?: string
  gstRate?: number
  cess?: number
  grossAmount?: number
  discountAmount?: number
  taxableValue?: number
  gstAmount?: number
}

export interface ManagerReviewEntry {
  id: string
  productId: string
  productName: string
  productHandle: string
  productSku: string
  customerId?: string
  reviewerName: string
  reviewerEmail?: string
  orderId?: string
  verified: boolean
  title: string
  description: string
  rating: number
  createdAt?: string
}

export interface ManagerProductReviewOption {
  productId: string
  productName: string
  productHandle: string
  productSku: string
  reviewCount: number
  averageRating: number
}

export interface ManagerReviewsPayload {
  reviews: ManagerReviewEntry[]
  productOptions: ManagerProductReviewOption[]
  stats: {
    totalReviews: number
    verifiedReviews: number
    averageRating: number
    reviewedProductsCount: number
  }
}

export interface Blog {
  rowIndex?: number
  blogId: string
  title: string
  keywords: string
  slug: string
  publishDate: string
  content: string
  metaDescription: string
  imageUrl: string
  imagePublicId: string
  published: boolean
  createdAt: string
  updatedAt: string
}

export interface Inquiry {
  rowIndex?: number
  id: string
  name: string
  email: string
  subject: string
  message: string
  submittedAt: string
  status: string
}

export interface Quote {
  rowIndex?: number
  id: string
  name: string
  email: string
  phone: string
  company: string
  application: string
  quantity: string
  description: string
  submittedAt: string
  status: string
  hasAttachment?: string
}

export interface Subscriber {
  rowIndex?: number
  id: string
  email: string
  source: string
  submittedAt: string
  status: string
}

export interface VisitorEvent {
  page: string
  referrer: string
  utmSource: string
  utmMedium: string
  utmCampaign: string
  timestamp?: string
}

export type AnalyticsMetricKey =
  | "totalOrders"
  | "successfulPayments"
  | "pendingOrders"
  | "cancelledOrders"
  | "revenue"
  | "wishlistActivity"
  | "cartActivity"

export interface TodayBusinessAnalytics {
  dateIST: string
  displayDate: string
  lastUpdatedAt: string
  lastUpdatedIST: string
  cards: {
    totalOrders: number
    successfulPayments: number
    pendingOrders: number
    cancelledOrders: number
    revenue: number
    cartActivity: number
    cartAdditions: number
    cartRemovals: number
    wishlistActivity: number
    wishlistAdditions: number
    wishlistRemovals: number
  }
}

export interface AnalyticsDetailPagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface TodayAnalyticsDetailsResponse {
  metric: AnalyticsMetricKey
  dateIST: string
  displayDate: string
  lastUpdatedIST: string
  rows: Record<string, string | number>[]
  pagination: AnalyticsDetailPagination
}

export interface StockTransactionItem {
  transactionId: string
  eventId: string
  orderId: string
  paymentId: string
  productId: string
  productName: string
  colorName: string
  action: "deduct" | "restore"
  quantity: number
  previousStock: number
  updatedStock: number
  status: string
  createdAt: string
}

export interface StockOrderLineInput {
  productId?: string
  handle?: string
  name?: string
  quantity: number
  colorId?: string
  colorName?: string
  packId?: string
  packQuantity?: number
}

export type ReturnStatus =
  | "Pending"
  | "Requested"
  | "Accepted"
  | "Approved"
  | "Return Received"
  | "Wallet Credited"
  | "Rejected"

export type ReturnRequestType = "Return" | "Cancellation"

export interface ReturnRequestRecord {
  rowIndex?: number
  returnId: string
  orderId: string
  customerId: string
  productId: string
  packId: string
  returnQuantity: number
  returnReason: string
  returnDescription: string
  supportingImages: string[]
  requestedAmount: number
  approvedAmount: number
  returnStatus: ReturnStatus
  managerRemarks: string
  createdAt: string
  updatedAt: string
  requestType?: ReturnRequestType
}

export interface CustomerWalletRecord {
  rowIndex?: number
  customerId: string
  availableBalance: number
  updatedAt: string
}

export interface WalletTransactionRecord {
  rowIndex?: number
  transactionId: string
  customerId: string
  transactionType: "Credit" | "Debit"
  amount: number
  referenceId: string
  orderId: string
  description: string
  createdAt: string
}

// ── Order Status Lifecycle Constants ──────────────────────────────────────────
export const ORDER_LIFECYCLE_SEQUENCE = [
  "Pending",
  "Accepted",
  "Packing",
  "Ready to Ship",
  "Shipping",
  "Collected",
] as const

export const ALLOWED_STATUS_TRANSITIONS: Record<string, string[]> = {
  Pending: ["Accepted", "Rejected", "Cancelled"],
  Accepted: ["Packing", "Cancelled"],
  Packing: ["Ready to Ship", "Cancelled"],
  "Ready to Ship": ["Shipping", "Cancelled"],
  Shipping: ["Collected", "Cancelled"],
  Collected: [],
  Rejected: [],
  Cancelled: [],
}

export const NEXT_STATUS_MAP: Record<string, string> = {
  Pending: "Accepted",
  Accepted: "Packing",
  Packing: "Ready to Ship",
  "Ready to Ship": "Shipping",
  Shipping: "Collected",
}

export const NEXT_ACTION_LABELS: Record<string, string> = {
  Accepted: "Start Packing",
  Packing: "Mark Ready to Ship",
  "Ready to Ship": "Mark as Shipping",
  Shipping: "Mark as Collected",
}

// ── Pure Helpers & In-Process Locks ───────────────────────────────────────────
export function slugify(str: string): string {
  return String(str || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
}

export function isAllowedShipmentEventSource(source?: string | null): boolean {
  const s = (source || "").trim().toLowerCase()
  return s === "delhivery_webhook" || s === "delhivery_cron" || s === "manager_manual" || s === "booking_api"
}

export function buildProductManagerReviewsData(
  products: Product[],
  productIdFilter?: string
): ManagerReviewsPayload {
  const cleanFilter = productIdFilter?.trim() || ""
  const allReviews: ManagerReviewEntry[] = []

  const productOptions: ManagerProductReviewOption[] = products.map((p) => {
    const resolvedProductId = p.productId || p.id
    const prodReviews = Array.isArray(p.reviews)
      ? p.reviews.filter((rev) => !rev.productId || rev.productId === resolvedProductId)
      : []

    let sumRating = 0
    for (const rev of prodReviews) {
      const rating = Math.min(5, Math.max(1, Math.round(Number(rev.rating) || 0)))
      sumRating += rating
      allReviews.push({
        id: rev.id,
        productId: resolvedProductId,
        productName: p.name,
        productHandle: p.handle,
        productSku: p.sku || p.partNumber || "",
        customerId: rev.customerId,
        reviewerName: rev.reviewerName || "CLASPO Customer",
        reviewerEmail: rev.reviewerEmail,
        orderId: rev.orderId,
        verified: rev.verified ?? Boolean(rev.orderId),
        title: rev.title || "",
        description: rev.description || "",
        rating,
        createdAt: rev.createdAt,
      })
    }

    const reviewCount = prodReviews.length
    return {
      productId: resolvedProductId,
      productName: p.name,
      productHandle: p.handle,
      productSku: p.sku || p.partNumber || "",
      reviewCount,
      averageRating: reviewCount > 0 ? sumRating / reviewCount : 0,
    }
  })

  allReviews.sort((a, b) => {
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0
    return tb - ta
  })

  const filteredReviews = cleanFilter
    ? allReviews.filter((r) => r.productId === cleanFilter)
    : allReviews

  const totalReviews = filteredReviews.length
  const verifiedReviews = filteredReviews.filter((r) => r.verified).length
  const averageRating =
    totalReviews > 0
      ? filteredReviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews
      : 0
  const reviewedProductsCount = new Set(allReviews.map((r) => r.productId)).size

  return {
    reviews: filteredReviews,
    productOptions,
    stats: {
      totalReviews,
      verifiedReviews,
      averageRating,
      reviewedProductsCount,
    },
  }
}

function createAsyncLock() {
  let chain: Promise<void> = Promise.resolve()
  return async function withLock<T>(fn: () => Promise<T>): Promise<T> {
    let release!: () => void
    const prev = chain
    chain = new Promise<void>((resolve) => {
      release = resolve
    })
    await prev
    try {
      return await fn()
    } finally {
      release()
    }
  }
}

export const withOrderRefundLock = createAsyncLock()
export const withBookingLock = createAsyncLock()
export const withCouponLock = createAsyncLock()
export const withEmailVerificationLock = createAsyncLock()
export const withNotificationLock = createAsyncLock()

export function invalidateOrdersCache() {}
export function invalidateCategoriesCache() {}
export function invalidateProductsCache() {}
