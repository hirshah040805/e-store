import crypto from "crypto"
import { prisma } from "@/lib/prisma"
import type {
  Blog,
  Inquiry,
  Quote,
  Subscriber,
  VisitorEvent,
  TodayBusinessAnalytics,
  AnalyticsMetricKey,
  TodayAnalyticsDetailsResponse,
} from "./types"

// ── Blogs ─────────────────────────────────────────────────────────────────────

export async function getBlogs(includeDrafts = false): Promise<Blog[]> {
  const rows = await prisma.blog.findMany({
    where: includeDrafts ? undefined : { published: true },
    orderBy: { createdAt: "desc" },
  })
  return rows.map((b) => ({
    blogId: b.blogId,
    title: b.title,
    keywords: b.keywords,
    slug: b.slug,
    publishDate: b.publishDate,
    content: b.content,
    metaDescription: b.metaDescription,
    imageUrl: b.imageUrl,
    imagePublicId: b.imagePublicId,
    published: b.published,
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
  }))
}

export async function getBlogBySlug(slug: string): Promise<Blog | null> {
  const b = await prisma.blog.findUnique({ where: { slug } })
  if (!b) return null
  return {
    blogId: b.blogId,
    title: b.title,
    keywords: b.keywords,
    slug: b.slug,
    publishDate: b.publishDate,
    content: b.content,
    metaDescription: b.metaDescription,
    imageUrl: b.imageUrl,
    imagePublicId: b.imagePublicId,
    published: b.published,
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
  }
}

export async function appendBlog(blog: Omit<Blog, "rowIndex">): Promise<Blog> {
  const blogId = blog.blogId || `blog_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`
  const created = await prisma.blog.create({
    data: {
      blogId,
      title: blog.title,
      keywords: blog.keywords,
      slug: blog.slug,
      publishDate: blog.publishDate,
      content: blog.content,
      metaDescription: blog.metaDescription,
      imageUrl: blog.imageUrl,
      imagePublicId: blog.imagePublicId,
      published: blog.published,
    },
  })
  return {
    ...blog,
    blogId: created.blogId,
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
  }
}

export async function updateBlog(
  blogId: string | number,
  updates: Partial<Blog>
): Promise<void> {
  await prisma.blog.update({
    where: { blogId: String(blogId) },
    data: {
      ...(updates.title !== undefined ? { title: updates.title } : {}),
      ...(updates.keywords !== undefined ? { keywords: updates.keywords } : {}),
      ...(updates.slug !== undefined ? { slug: updates.slug } : {}),
      ...(updates.publishDate !== undefined ? { publishDate: updates.publishDate } : {}),
      ...(updates.content !== undefined ? { content: updates.content } : {}),
      ...(updates.metaDescription !== undefined ? { metaDescription: updates.metaDescription } : {}),
      ...(updates.imageUrl !== undefined ? { imageUrl: updates.imageUrl } : {}),
      ...(updates.imagePublicId !== undefined ? { imagePublicId: updates.imagePublicId } : {}),
      ...(updates.published !== undefined ? { published: updates.published } : {}),
      updatedAt: new Date(),
    },
  }).catch(() => {})
}

export async function updateBlogPublished(
  blogId: string | number,
  published: boolean
): Promise<void> {
  await updateBlog(String(blogId), { published })
}

export async function deleteBlog(blogId: string | number): Promise<void> {
  await prisma.blog.delete({ where: { blogId: String(blogId) } }).catch(() => {})
}

// ── Inquiries, Quotes, Subscribers ────────────────────────────────────────────

export async function appendInquiry(
  data: Omit<Inquiry, "rowIndex" | "status" | "id" | "submittedAt">
): Promise<void> {
  const id = `inq_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`
  await prisma.inquiry.create({
    data: {
      id,
      name: data.name,
      email: data.email.trim().toLowerCase(),
      subject: data.subject,
      message: data.message,
      submittedAt: new Date(),
      status: "New",
    },
  })
}

export async function getAllInquiries(): Promise<(Inquiry & { rowIndex: number })[]> {
  const rows = await prisma.inquiry.findMany({ orderBy: { submittedAt: "desc" } })
  return rows.map((r, i) => ({
    rowIndex: i + 2,
    id: r.id,
    name: r.name,
    email: r.email,
    subject: r.subject,
    message: r.message,
    submittedAt: r.submittedAt.toISOString(),
    status: r.status,
  }))
}

export async function appendQuote(
  data: Omit<Quote, "rowIndex" | "status" | "id" | "submittedAt">
): Promise<void> {
  const id = `qt_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`
  await prisma.quote.create({
    data: {
      id,
      name: data.name,
      email: data.email.trim().toLowerCase(),
      phone: data.phone,
      company: data.company,
      application: data.application,
      quantity: data.quantity,
      description: data.description,
      submittedAt: new Date(),
      status: "New",
      hasAttachment: data.hasAttachment || "false",
    },
  })
}

export async function getAllQuotes(): Promise<(Quote & { rowIndex: number })[]> {
  const rows = await prisma.quote.findMany({ orderBy: { submittedAt: "desc" } })
  return rows.map((r, i) => ({
    rowIndex: i + 2,
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    company: r.company,
    application: r.application,
    quantity: r.quantity,
    description: r.description,
    submittedAt: r.submittedAt.toISOString(),
    status: r.status,
    hasAttachment: r.hasAttachment,
  }))
}

export async function appendSubscriber(
  data: Omit<Subscriber, "rowIndex" | "status" | "id" | "submittedAt">
): Promise<void> {
  const id = `sub_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`
  const email = data.email.trim().toLowerCase()
  await prisma.subscriber.upsert({
    where: { email },
    create: {
      id,
      email,
      source: data.source || "website",
      submittedAt: new Date(),
      status: "Active",
    },
    update: { status: "Active" },
  })
}

export async function getAllSubscribers(): Promise<(Subscriber & { rowIndex: number })[]> {
  const rows = await prisma.subscriber.findMany({ orderBy: { submittedAt: "desc" } })
  return rows.map((r, i) => ({
    rowIndex: i + 2,
    id: r.id,
    email: r.email,
    source: r.source,
    submittedAt: r.submittedAt.toISOString(),
    status: r.status,
  }))
}

// ── Analytics ─────────────────────────────────────────────────────────────────

function getTodayISTBounds() {
  const now = new Date()
  const istOffsetMs = 5.5 * 60 * 60 * 1000
  const istNow = new Date(now.getTime() + istOffsetMs)
  const dateIST = istNow.toISOString().slice(0, 10)
  const startUtc = new Date(new Date(`${dateIST}T00:00:00.000Z`).getTime() - istOffsetMs)
  const endUtc = new Date(startUtc.getTime() + 24 * 60 * 60 * 1000)
  return { dateIST, startUtc, endUtc, now }
}

export async function appendVisitorEvent(event: VisitorEvent): Promise<void> {
  await prisma.visitorEvent.create({
    data: {
      eventId: `vis_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      page: event.page || "/",
      referrer: event.referrer || "",
      utmSource: event.utmSource || "",
      utmMedium: event.utmMedium || "",
      utmCampaign: event.utmCampaign || "",
      timestamp: new Date(),
    },
  })
}

export async function recordDailyVisit(options: { isUniqueVisitor: boolean }): Promise<void> {
  const { dateIST } = getTodayISTBounds()
  await prisma.dailyAnalytics.upsert({
    where: { dateIST },
    create: {
      dateIST,
      totalVisits: 1,
      uniqueVisitors: options.isUniqueVisitor ? 1 : 0,
      hourlyVisitsJson: "{}",
    },
    update: {
      totalVisits: { increment: 1 },
      ...(options.isUniqueVisitor ? { uniqueVisitors: { increment: 1 } } : {}),
    },
  })
}

function formatISTTimestamp(date: Date): string {
  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  })
}

function formatOrderProducts(order: {
  orderItems: Array<{ productName: string; quantity: number; colorName?: string; packLabel?: string }>
  itemsRaw: string
}): string {
  if (order.orderItems && order.orderItems.length > 0) {
    return order.orderItems
      .map((it) => {
        const variant = [it.colorName, it.packLabel].filter(Boolean).join(" / ")
        return `${it.productName}${variant ? ` (${variant})` : ""} × ${it.quantity}`
      })
      .join(", ")
  }
  try {
    const parsed = JSON.parse(order.itemsRaw || "[]")
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed
        .map((it: any) => `${it.name || it.productName || "Product"} × ${it.quantity || 1}`)
        .join(", ")
    }
  } catch {}
  return "—"
}

export async function getTodayBusinessAnalytics(
  _forceRefresh?: boolean
): Promise<TodayBusinessAnalytics> {
  const { dateIST, startUtc, endUtc, now } = getTodayISTBounds()
  const [orders, activities] = await Promise.all([
    prisma.order.findMany({ where: { createdAt: { gte: startUtc, lt: endUtc } } }),
    prisma.userActivity.findMany({ where: { createdAt: { gte: startUtc, lt: endUtc } } }),
  ])

  let successfulPayments = 0
  let pendingOrders = 0
  let cancelledOrders = 0
  let revenue = 0

  for (const o of orders) {
    const ps = o.paymentStatus.toLowerCase()
    const os = o.orderStatus.toLowerCase()
    if (os === "cancelled" || os === "rejected") cancelledOrders++
    else if (ps === "paid" || ps === "captured") {
      successfulPayments++
      revenue += Number(o.totalAmount)
    } else {
      pendingOrders++
    }
  }

  let cartAdditions = 0
  let cartRemovals = 0
  let wishlistAdditions = 0
  let wishlistRemovals = 0
  for (const a of activities) {
    if (a.activityType === "CART_ADD") cartAdditions++
    else if (a.activityType === "CART_REMOVE" || a.activityType === "CART_CLEAR") cartRemovals++
    else if (a.activityType === "WISHLIST_ADD") wishlistAdditions++
    else if (a.activityType === "WISHLIST_REMOVE") wishlistRemovals++
  }

  return {
    dateIST,
    displayDate: dateIST,
    lastUpdatedAt: now.toISOString(),
    lastUpdatedIST: now.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
    cards: {
      totalOrders: orders.length,
      successfulPayments,
      pendingOrders,
      cancelledOrders,
      revenue: Math.round(revenue * 100) / 100,
      cartActivity: cartAdditions - cartRemovals,
      cartAdditions,
      cartRemovals,
      wishlistActivity: wishlistAdditions - wishlistRemovals,
      wishlistAdditions,
      wishlistRemovals,
    },
  }
}

export async function getTodayAnalyticsDetails(params: {
  metric: AnalyticsMetricKey
  page?: number
  limit?: number
}): Promise<TodayAnalyticsDetailsResponse> {
  const { dateIST, startUtc, endUtc, now } = getTodayISTBounds()
  const page = Math.max(1, params.page ?? 1)
  const limit = Math.max(1, Math.min(50, params.limit ?? 5))
  const skip = (page - 1) * limit
  const rows: Record<string, string | number>[] = []
  let total = 0

  if (params.metric === "cartActivity" || params.metric === "wishlistActivity") {
    const types =
      params.metric === "cartActivity"
        ? ["CART_ADD", "CART_REMOVE", "CART_UPDATE", "CART_CLEAR"]
        : ["WISHLIST_ADD", "WISHLIST_REMOVE"]

    const where = { createdAt: { gte: startUtc, lt: endUtc }, activityType: { in: types } }
    const [acts, count] = await Promise.all([
      prisma.userActivity.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.userActivity.count({ where }),
    ])
    total = count

    const missingUserIds = [...new Set(acts.filter((a) => !a.customerEmail && a.userId && a.userId !== "guest").map((a) => a.userId))]
    const missingProdIds = [...new Set(acts.filter((a) => !a.productName && a.productId).map((a) => a.productId))]

    const [usersMap, prodsMap] = await Promise.all([
      missingUserIds.length > 0
        ? prisma.user
            .findMany({ where: { userId: { in: missingUserIds } }, select: { userId: true, email: true, fullName: true } })
            .then((list) => new Map(list.map((u) => [u.userId, u])))
        : Promise.resolve(new Map<string, { userId: string; email: string; fullName: string }>()),
      missingProdIds.length > 0
        ? prisma.product
            .findMany({ where: { productId: { in: missingProdIds } }, select: { productId: true, productName: true } })
            .then((list) => new Map(list.map((p) => [p.productId, p.productName])))
        : Promise.resolve(new Map<string, string>()),
    ])

    for (const a of acts) {
      const userFallback = usersMap.get(a.userId)
      const email = a.customerEmail || userFallback?.email || ""
      const name = a.customerName || userFallback?.fullName || ""
      const prodName = a.productName || prodsMap.get(a.productId) || a.description || "—"
      const actionLabel =
        a.action ||
        (a.activityType.endsWith("_ADD")
          ? "Added"
          : a.activityType === "CART_CLEAR"
            ? "Cleared"
            : a.activityType === "CART_UPDATE"
              ? "Updated"
              : "Removed")

      rows.push({
        activityId: a.activityId,
        customerEmail: email || (a.userId === "guest" ? "Anonymous" : "—"),
        customerName: name || (a.userId === "guest" ? "Guest Visitor" : "—"),
        productName: prodName,
        variant: a.variant || "—",
        action: actionLabel,
        quantity: a.quantity ?? 1,
        activityDate: formatISTTimestamp(a.createdAt),
        createdAt: a.createdAt.toISOString(),
      })
    }
  } else {
    const baseWhere: Record<string, unknown> = { createdAt: { gte: startUtc, lt: endUtc } }
    if (params.metric === "successfulPayments" || params.metric === "revenue") {
      baseWhere.orderStatus = { notIn: ["Cancelled", "Rejected", "cancelled", "rejected"] }
      baseWhere.paymentStatus = { in: ["Paid", "paid", "Captured", "captured"] }
    } else if (params.metric === "cancelledOrders") {
      baseWhere.orderStatus = { in: ["Cancelled", "Rejected", "cancelled", "rejected"] }
    } else if (params.metric === "pendingOrders") {
      baseWhere.orderStatus = { notIn: ["Cancelled", "Rejected", "cancelled", "rejected"] }
      baseWhere.paymentStatus = { notIn: ["Paid", "paid", "Captured", "captured"] }
    }

    const [orders, count] = await Promise.all([
      prisma.order.findMany({
        where: baseWhere,
        include: {
          orderItems: { select: { productName: true, quantity: true, colorName: true, packLabel: true } },
          payments: { orderBy: { createdAt: "desc" }, take: 1 },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.order.count({ where: baseWhere }),
    ])
    total = count

    for (const o of orders) {
      const latestPayment = o.payments[0]
      const productsSummary = formatOrderProducts(o)
      const orderAmt = Number(o.totalAmount)
      const paidAmt = Number(latestPayment?.amount ?? o.totalAmount)
      const paymentTime = latestPayment?.createdAt || o.createdAt
      const cancelTime = o.rejectedAt || o.lastStatusUpdatedAt || o.updatedAt

      rows.push({
        orderId: o.orderId,
        paymentId: latestPayment?.transactionId || o.transactionId || latestPayment?.id || o.orderId,
        customerName: o.customerName || "—",
        customerEmail: o.email || "—",
        products: productsSummary,
        paymentMethod: latestPayment?.paymentMethod || o.paymentMethod || "—",
        orderAmount: orderAmt,
        paymentAmount: paidAmt,
        confirmedAmount: paidAmt,
        orderStatus: o.orderStatus,
        paymentStatus: o.paymentStatus,
        currentStatus: `${o.orderStatus} (${o.paymentStatus})`,
        cancellationReason: o.rejectionReason || "—",
        refundStatus: latestPayment?.refundStatus || "—",
        cancellationStatus: o.orderStatus,
        orderDate: formatISTTimestamp(o.createdAt),
        paymentDate: formatISTTimestamp(paymentTime),
        cancellationDate: formatISTTimestamp(cancelTime),
        createdAt: o.createdAt.toISOString(),
      })
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / limit))

  return {
    metric: params.metric,
    dateIST,
    displayDate: dateIST,
    lastUpdatedIST: now.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
    rows,
    pagination: { page, limit, total, totalPages },
  }
}
