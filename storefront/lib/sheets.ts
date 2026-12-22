/**
 * @file lib/sheets.ts
 * @description Unified Prisma PostgreSQL data-access entry point for CLASPO.
 *   Re-exports all domain types, helpers, and PostgreSQL operations from @/lib/db.
 */

import * as db from "./db"

export * from "./db"

// Backward-compatible customer aliases
export const getAllCustomers = db.getAllUsers
export const getCustomerByEmail = db.getUserByEmail
export const getCustomerByUsername = db.getUserByUsername
export const getCustomerById = db.getUserById
export const appendCustomer = db.appendUser
export const updateCustomer = db.updateUser

// Backward-compatible TTL-cache-style .invalidate() wrappers (no-ops on PostgreSQL)
export const getAllProductManagers = Object.assign(
  () => db.getAllProductManagers(),
  { invalidate: () => {} }
)
export const getOrdersByEmail = Object.assign(
  (email: string) => db.getOrdersByEmail(email),
  { invalidate: () => {} }
)
export const getOrdersByUserId = Object.assign(
  (userId: string) => db.getOrdersByUserId(userId),
  { invalidate: () => {} }
)
export const getAllOrders = Object.assign(
  () => db.getAllOrders(),
  { invalidate: () => {} }
)
export const getOrderByPaymentId = Object.assign(
  (paymentId: string) => db.getOrderByPaymentId(paymentId),
  { invalidate: () => {} }
)
export const getBlogs = Object.assign(
  (includeDrafts?: boolean) => db.getBlogs(includeDrafts),
  { invalidate: () => {} }
)
export const getAllInquiries = Object.assign(
  () => db.getAllInquiries(),
  { invalidate: () => {} }
)
export const getAllQuotes = Object.assign(
  () => db.getAllQuotes(),
  { invalidate: () => {} }
)
export const getAllSubscribers = Object.assign(
  () => db.getAllSubscribers(),
  { invalidate: () => {} }
)

// Backward-compatible pagination & analytics wrappers
export function getPaginatedOrdersFromSheet(
  page = 1,
  limit = 20,
  status?: string,
  search?: string
) {
  return db.getPaginatedOrdersFromDb({ page, limit, status, search })
}

export function getOrderStatusCountsFromSheet() {
  return db.getOrderStatusCountsFromDb()
}

export function getTodayAnalyticsDetails(
  metric: db.AnalyticsMetricKey,
  page = 1,
  limit = 20,
  _forceRefresh?: boolean
) {
  return db.getTodayAnalyticsDetails({ metric, page, limit })
}
