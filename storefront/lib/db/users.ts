import crypto from "crypto"
import { prisma } from "@/lib/prisma"
import type {
  User,
  ProductManager,
  UserActivityRecord,
  PasswordResetRecord,
  EmailVerificationRecord,
  EmailVerificationStatus,
  PmNotificationRecord,
  PmNotificationType,
} from "./types"

function mapUser(u: {
  userId: string
  fullName: string
  username: string
  phoneNumber: string
  email: string
  passwordHash: string
  provider: string
  profileImage: string
  emailVerified: string
  createdAt: Date
  updatedAt: Date
}): User {
  return {
    userId: u.userId,
    fullName: u.fullName,
    username: u.username,
    phoneNumber: u.phoneNumber,
    email: u.email,
    passwordHash: u.passwordHash,
    provider: (u.provider === "google" ? "google" : "credentials") as "credentials" | "google",
    profileImage: u.profileImage,
    emailVerified: u.emailVerified,
    createdAt: u.createdAt.toISOString(),
    updatedAt: u.updatedAt.toISOString(),
  }
}

export async function getAllUsers(): Promise<User[]> {
  const rows = await prisma.user.findMany({ orderBy: { createdAt: "desc" } })
  return rows.map(mapUser)
}

export async function getUserByEmail(email: string): Promise<User | null> {
  const u = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } })
  return u ? mapUser(u) : null
}

export async function getUserByUsername(username: string): Promise<User | null> {
  const u = await prisma.user.findUnique({ where: { username: username.trim().toLowerCase() } })
  return u ? mapUser(u) : null
}

export async function getUserById(userId: string): Promise<User | null> {
  const u = await prisma.user.findUnique({ where: { userId } })
  return u ? mapUser(u) : null
}

export async function appendUser(user: Omit<User, "rowIndex">): Promise<User> {
  const created = await prisma.user.create({
    data: {
      userId: user.userId,
      fullName: user.fullName,
      username: user.username.trim().toLowerCase(),
      phoneNumber: user.phoneNumber || "",
      email: user.email.trim().toLowerCase(),
      passwordHash: user.passwordHash || "",
      provider: user.provider || "credentials",
      profileImage: user.profileImage || "",
      emailVerified: user.emailVerified || "false",
      createdAt: user.createdAt ? new Date(user.createdAt) : new Date(),
      updatedAt: user.updatedAt ? new Date(user.updatedAt) : new Date(),
    },
  })
  return mapUser(created)
}

export async function updateUser(userId: string, updates: Partial<User>): Promise<boolean> {
  try {
    await prisma.user.update({
      where: { userId },
      data: {
        ...(updates.fullName !== undefined ? { fullName: updates.fullName } : {}),
        ...(updates.username !== undefined ? { username: updates.username.trim().toLowerCase() } : {}),
        ...(updates.phoneNumber !== undefined ? { phoneNumber: updates.phoneNumber } : {}),
        ...(updates.email !== undefined ? { email: updates.email.trim().toLowerCase() } : {}),
        ...(updates.passwordHash !== undefined ? { passwordHash: updates.passwordHash } : {}),
        ...(updates.provider !== undefined ? { provider: updates.provider } : {}),
        ...(updates.profileImage !== undefined ? { profileImage: updates.profileImage } : {}),
        ...(updates.emailVerified !== undefined ? { emailVerified: updates.emailVerified } : {}),
        updatedAt: new Date(),
      },
    })
    return true
  } catch {
    return false
  }
}

function mapManager(m: {
  managerId: string
  email: string
  passwordHash: string
  role: string
  isActive: boolean
  tokenVersion: number
  lastLoginAt: Date | null
  createdAt: Date
  updatedAt: Date
}): ProductManager {
  return {
    managerId: m.managerId,
    email: m.email,
    passwordHash: m.passwordHash,
    role: m.role,
    isActive: m.isActive,
    tokenVersion: m.tokenVersion,
    lastLoginAt: m.lastLoginAt ? m.lastLoginAt.toISOString() : "",
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  }
}

export async function getAllProductManagers(): Promise<ProductManager[]> {
  const rows = await prisma.productManager.findMany()
  return rows.map(mapManager)
}

export async function getProductManagerByEmail(email: string): Promise<ProductManager | null> {
  const m = await prisma.productManager.findUnique({ where: { email: email.trim().toLowerCase() } })
  return m ? mapManager(m) : null
}

export async function updateProductManager(
  managerId: string,
  updates: Partial<ProductManager>
): Promise<boolean> {
  try {
    await prisma.productManager.update({
      where: { managerId },
      data: {
        ...(updates.email !== undefined ? { email: updates.email.trim().toLowerCase() } : {}),
        ...(updates.passwordHash !== undefined ? { passwordHash: updates.passwordHash } : {}),
        ...(updates.role !== undefined ? { role: updates.role } : {}),
        ...(updates.isActive !== undefined ? { isActive: updates.isActive } : {}),
        ...(updates.tokenVersion !== undefined ? { tokenVersion: updates.tokenVersion } : {}),
        ...(updates.lastLoginAt !== undefined
          ? { lastLoginAt: updates.lastLoginAt ? new Date(updates.lastLoginAt) : null }
          : {}),
        updatedAt: new Date(),
      },
    })
    return true
  } catch {
    return false
  }
}

export async function upsertProductManager(
  manager: Omit<ProductManager, "rowIndex" | "createdAt" | "updatedAt"> & {
    createdAt?: string
    updatedAt?: string
  }
): Promise<ProductManager> {
  const now = new Date()
  const res = await prisma.productManager.upsert({
    where: { managerId: manager.managerId },
    create: {
      managerId: manager.managerId,
      email: manager.email.trim().toLowerCase(),
      passwordHash: manager.passwordHash,
      role: manager.role || "manager",
      isActive: manager.isActive,
      tokenVersion: manager.tokenVersion || 1,
      lastLoginAt: manager.lastLoginAt ? new Date(manager.lastLoginAt) : null,
      createdAt: manager.createdAt ? new Date(manager.createdAt) : now,
      updatedAt: manager.updatedAt ? new Date(manager.updatedAt) : now,
    },
    update: {
      email: manager.email.trim().toLowerCase(),
      passwordHash: manager.passwordHash,
      role: manager.role || "manager",
      isActive: manager.isActive,
      tokenVersion: manager.tokenVersion || 1,
      lastLoginAt: manager.lastLoginAt ? new Date(manager.lastLoginAt) : null,
      updatedAt: now,
    },
  })
  return mapManager(res)
}

export interface UserActivityMeta {
  customerEmail?: string
  customerName?: string
  action?: string
  productId?: string
  productName?: string
  variant?: string
  quantity?: number
  orderId?: string
  paymentRef?: string
  sessionId?: string
}

function mapUserActivityRow(r: {
  activityId: string
  userId: string
  customerEmail: string
  customerName: string
  activityType: string
  action: string
  productId: string
  productName: string
  variant: string
  quantity: number
  orderId: string
  paymentRef: string
  sessionId: string
  description: string
  createdAt: Date
}): UserActivityRecord {
  return {
    activityId: r.activityId,
    userId: r.userId,
    customerEmail: r.customerEmail,
    customerName: r.customerName,
    activityType: r.activityType,
    action: r.action,
    productId: r.productId,
    productName: r.productName,
    variant: r.variant,
    quantity: r.quantity,
    orderId: r.orderId,
    paymentRef: r.paymentRef,
    sessionId: r.sessionId,
    description: r.description,
    createdAt: r.createdAt.toISOString(),
  }
}

export async function logUserActivity(
  userId: string,
  activityType: string,
  description: string,
  idempotencyKey?: string,
  meta?: UserActivityMeta
): Promise<UserActivityRecord> {
  const cleanKey = idempotencyKey?.trim() || undefined
  if (cleanKey) {
    const existing = await prisma.userActivity.findUnique({
      where: { idempotencyKey: cleanKey },
    })
    if (existing) {
      return mapUserActivityRow(existing)
    }
  }

  const activityId = `act_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`
  try {
    const created = await prisma.userActivity.create({
      data: {
        activityId,
        userId: userId || "guest",
        customerEmail: meta?.customerEmail?.trim() || "",
        customerName: meta?.customerName?.trim() || "",
        activityType,
        action: meta?.action?.trim() || "",
        productId: meta?.productId?.trim() || "",
        productName: meta?.productName?.trim() || "",
        variant: meta?.variant?.trim() || "",
        quantity: typeof meta?.quantity === "number" && meta.quantity > 0 ? Math.floor(meta.quantity) : 1,
        orderId: meta?.orderId?.trim() || "",
        paymentRef: meta?.paymentRef?.trim() || "",
        sessionId: meta?.sessionId?.trim() || "",
        idempotencyKey: cleanKey,
        description,
        createdAt: new Date(),
      },
    })
    return mapUserActivityRow(created)
  } catch (err: any) {
    if (cleanKey && err?.code === "P2002") {
      const winner = await prisma.userActivity.findUnique({
        where: { idempotencyKey: cleanKey },
      })
      if (winner) return mapUserActivityRow(winner)
    }
    throw err
  }
}

export async function claimAnonymousActivities(
  sessionId: string,
  user: { userId: string; email: string; fullName?: string }
): Promise<number> {
  const sid = sessionId.trim()
  if (!sid || !user.userId || !user.email) return 0

  const res = await prisma.userActivity.updateMany({
    where: {
      sessionId: sid,
      userId: "guest",
      customerEmail: "",
    },
    data: {
      userId: user.userId,
      customerEmail: user.email.trim().toLowerCase(),
      customerName: (user.fullName || "").trim(),
    },
  })
  return res.count
}

export async function getUserActivities(
  userId: string,
  _limit?: number
): Promise<UserActivityRecord[]> {
  const rows = await prisma.userActivity.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  })
  return rows.map(mapUserActivityRow)
}

export async function appendPasswordReset(
  reset: Omit<PasswordResetRecord, "rowIndex">
): Promise<PasswordResetRecord> {
  const created = await prisma.passwordReset.create({
    data: {
      resetId: reset.resetId,
      userId: reset.userId,
      email: reset.email.trim().toLowerCase(),
      tokenHash: reset.tokenHash,
      expiresAt: new Date(reset.expiresAt),
      used: reset.used === "true",
      createdAt: reset.createdAt ? new Date(reset.createdAt) : new Date(),
    },
  })
  return {
    resetId: created.resetId,
    userId: created.userId,
    email: created.email,
    tokenHash: created.tokenHash,
    expiresAt: created.expiresAt.toISOString(),
    used: created.used ? "true" : "false",
    createdAt: created.createdAt.toISOString(),
  }
}

export async function getPasswordResetByTokenHash(
  tokenHash: string,
  _options?: unknown
): Promise<PasswordResetRecord | null> {
  const r = await prisma.passwordReset.findUnique({ where: { tokenHash } })
  if (!r) return null
  return {
    resetId: r.resetId,
    userId: r.userId,
    email: r.email,
    tokenHash: r.tokenHash,
    expiresAt: r.expiresAt.toISOString(),
    used: r.used ? "true" : "false",
    createdAt: r.createdAt.toISOString(),
  }
}

export async function markPasswordResetAsUsed(resetId: string): Promise<boolean> {
  try {
    await prisma.passwordReset.update({
      where: { resetId },
      data: { used: true },
    })
    return true
  } catch {
    return false
  }
}

export async function getLatestEmailVerification(
  email: string
): Promise<EmailVerificationRecord | null> {
  const r = await prisma.emailVerification.findFirst({
    where: { email: email.trim().toLowerCase() },
    orderBy: { createdAt: "desc" },
  })
  if (!r) return null
  return {
    verificationId: r.verificationId,
    email: r.email,
    otpHash: r.otpHash,
    attempts: r.attempts,
    maxAttempts: r.maxAttempts,
    status: r.status as EmailVerificationStatus,
    lastSentAt: r.lastSentAt.toISOString(),
    expiresAt: r.expiresAt.toISOString(),
    verifiedAt: r.verifiedAt ? r.verifiedAt.toISOString() : "",
    createdAt: r.createdAt.toISOString(),
  }
}

export async function upsertEmailVerification(params: {
  email: string
  otpHash: string
  expiresAt: string
  maxAttempts?: number
  cooldownMs?: number
}): Promise<{ ok: true; record: EmailVerificationRecord } | { ok: false; retryAfterSeconds: number }> {
  const normalizedEmail = params.email.trim().toLowerCase()
  const now = new Date()
  const verificationId = `ver_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`
  await prisma.emailVerification.updateMany({
    where: { email: normalizedEmail, status: "Pending" },
    data: { status: "Expired" },
  })
  const created = await prisma.emailVerification.create({
    data: {
      verificationId,
      email: normalizedEmail,
      otpHash: params.otpHash,
      attempts: 0,
      maxAttempts: params.maxAttempts ?? 5,
      status: "Pending",
      lastSentAt: now,
      expiresAt: new Date(params.expiresAt),
      createdAt: now,
    },
  })
  return {
    ok: true,
    record: {
      verificationId: created.verificationId,
      email: created.email,
      otpHash: created.otpHash,
      attempts: created.attempts,
      maxAttempts: created.maxAttempts,
      status: created.status as EmailVerificationStatus,
      lastSentAt: created.lastSentAt.toISOString(),
      expiresAt: created.expiresAt.toISOString(),
      verifiedAt: "",
      createdAt: created.createdAt.toISOString(),
    },
  }
}

export async function updateEmailVerificationRecord(
  verificationId: string,
  updates: Partial<EmailVerificationRecord>
): Promise<boolean> {
  try {
    await prisma.emailVerification.update({
      where: { verificationId },
      data: {
        ...(updates.attempts !== undefined ? { attempts: updates.attempts } : {}),
        ...(updates.status !== undefined ? { status: updates.status } : {}),
        ...(updates.verifiedAt !== undefined
          ? { verifiedAt: updates.verifiedAt ? new Date(updates.verifiedAt) : null }
          : {}),
        ...(updates.lastSentAt !== undefined ? { lastSentAt: new Date(updates.lastSentAt) } : {}),
      },
    })
    return true
  } catch {
    return false
  }
}

export async function getPmNotifications(): Promise<PmNotificationRecord[]> {
  const rows = await prisma.pmNotification.findMany({
    orderBy: { createdAt: "desc" },
  })
  return rows.map((r) => ({
    notificationId: r.notificationId,
    type: r.type as PmNotificationType,
    title: r.title,
    message: r.message,
    orderId: r.orderId,
    customerName: r.customerName,
    isRead: r.isRead,
    createdAt: r.createdAt.toISOString(),
    readAt: r.readAt ? r.readAt.toISOString() : "",
  }))
}

export async function createPmNotification(params: {
  type: PmNotificationType
  title: string
  message: string
  orderId: string
  customerName: string
  idempotencyKey?: string
  createdAt?: string
}): Promise<PmNotificationRecord> {
  const notificationId = `notif_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`
  const created = await prisma.pmNotification.create({
    data: {
      notificationId,
      type: params.type,
      title: params.title,
      message: params.message,
      orderId: params.orderId,
      customerName: params.customerName,
      isRead: false,
      createdAt: new Date(),
    },
  })
  return {
    notificationId: created.notificationId,
    type: created.type as PmNotificationType,
    title: created.title,
    message: created.message,
    orderId: created.orderId,
    customerName: created.customerName,
    isRead: created.isRead,
    createdAt: created.createdAt.toISOString(),
    readAt: "",
  }
}

export async function updatePmNotificationReadStatus(
  notificationId: string,
  isRead: boolean
): Promise<boolean> {
  try {
    await prisma.pmNotification.update({
      where: { notificationId },
      data: { isRead, readAt: isRead ? new Date() : null },
    })
    return true
  } catch {
    return false
  }
}

export async function markAllPmNotificationsRead(): Promise<number> {
  const res = await prisma.pmNotification.updateMany({
    where: { isRead: false },
    data: { isRead: true, readAt: new Date() },
  })
  return res.count
}

export async function deletePmNotification(notificationId: string): Promise<boolean> {
  try {
    await prisma.pmNotification.delete({ where: { notificationId } })
    return true
  } catch {
    return false
  }
}
