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
    else if (a.activityType === "CART_REMOVE") cartRemovals++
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
  const limit = Math.max(1, Math.min(100, params.limit ?? 20))
  const rows: Record<string, string | number>[] = []

  if (params.metric === "cartActivity" || params.metric === "wishlistActivity") {
    const types =
      params.metric === "cartActivity"
        ? ["CART_ADD", "CART_REMOVE"]
        : ["WISHLIST_ADD", "WISHLIST_REMOVE"]
    const acts = await prisma.userActivity.findMany({
      where: { createdAt: { gte: startUtc, lt: endUtc }, activityType: { in: types } },
      orderBy: { createdAt: "desc" },
    })
    for (const a of acts) {
      rows.push({
        activityId: a.activityId,
        userId: a.userId,
        activityType: a.activityType,
        description: a.description,
        createdAt: a.createdAt.toISOString(),
      })
    }
  } else {
    const orders = await prisma.order.findMany({
      where: { createdAt: { gte: startUtc, lt: endUtc } },
      orderBy: { createdAt: "desc" },
    })
    for (const o of orders) {
      rows.push({
        orderId: o.orderId,
        customerName: o.customerName,
        email: o.email,
        totalAmount: Number(o.totalAmount),
        paymentStatus: o.paymentStatus,
        orderStatus: o.orderStatus,
        createdAt: o.createdAt.toISOString(),
      })
    }
  }

  const total = rows.length
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const paged = rows.slice((page - 1) * limit, page * limit)

  return {
    metric: params.metric,
    dateIST,
    displayDate: dateIST,
    lastUpdatedIST: now.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
    rows: paged,
    pagination: { page, limit, total, totalPages },
  }
}
