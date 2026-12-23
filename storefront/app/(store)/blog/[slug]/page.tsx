/**
 * @file app/(store)/blog/[slug]/page.tsx
 * @description Dynamic blog detail page — SSG Server Component.
 *   Generates static paths for all published blog slugs at build time.
 *   Fetches individual blog data by slug from Google Sheets.
 *   Renders title, cover image, keyword tags, meta lead paragraph,
 *   and multi-paragraph content with a breadcrumb trail.
 *
 *   Returns 404 if the slug doesn't exist or the post is unpublished.
 *   Revalidates every 3600 seconds (1 hour) via ISR.
 *
 * @owner Heet-P
 * @lastModified May 16, 2026
 */

import { getBlogBySlug, getBlogs } from "@/lib/sheets"
import { notFound } from "next/navigation"
import Image from "next/image"
import Link from "next/link"
import type { Metadata } from "next"
import BackButton from "@/components/BackButton"

export const revalidate = 3600

export async function generateStaticParams() {
  const blogs = await getBlogs(true)
  return blogs.map((b) => ({ slug: b.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const blog = await getBlogBySlug(slug)
  if (!blog) return { title: "Blog Not Found" }
  return {
    title: blog.title,
    description: blog.metaDescription,
    keywords: blog.keywords,
    openGraph: {
      title: blog.title,
      description: blog.metaDescription,
      images: blog.imageUrl ? [blog.imageUrl] : [],
      type: "article",
    },
  }
}

function isValidUrl(url: string) {
  if (!url || url === "-") return false
  if (url.startsWith("/")) return true
  try { new URL(url); return true } catch { return false }
}

// Simple markdown-like renderer (bold, newlines)
function renderContent(content: string) {
  return content
    .split("\n\n")
    .map((para, i) => <p key={i} style={{ marginBottom: 20, lineHeight: 1.8, color: "var(--text2)", fontSize: 16 }}>{para}</p>)
}

export default async function BlogDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const blog = await getBlogBySlug(slug)

  if (!blog || !blog.published) notFound()

  const BASE = process.env.NEXT_PUBLIC_STORE_URL ?? "https://claspo.store"
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: blog.title,
    description: blog.metaDescription ?? "",
    datePublished: blog.publishDate ?? "",
    image: isValidUrl(blog.imageUrl) ? blog.imageUrl : undefined,
    url: `${BASE}/blog/${blog.slug}`,
    author: {
      "@type": "Organization",
      name: "CLASPO",
      url: BASE,
    },
    publisher: {
      "@type": "Organization",
      name: "CLASPO",
      url: BASE,
    },
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026") }}
      />
      <main className="ref-article-page">
        <style>{`
          .ref-article-page {
            min-height: 100vh;
            background: #ffffff;
            padding: calc(76px + clamp(28px, 4vw, 64px)) max(4.8%, calc((100vw - 1550px) / 2)) clamp(36px, 5vw, 84px);
          }
          .ref-article-back {
            font-size: 15px;
            color: #211c1d;
            text-decoration: none;
            font-weight: 400;
          }
          .ref-article-back:hover {
            color: #ac081b;
          }
          .ref-article-head {
            max-width: 750px;
            margin: 48px auto 32px;
          }
          .ref-article-eyebrow {
            display: block;
            font-size: 12px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.13em;
            color: #a5081a;
            line-height: 16px;
          }
          .ref-article-h1 {
            font-size: clamp(38px, 4.4vw, 76px);
            font-weight: 700;
            line-height: 1.08;
            letter-spacing: -0.045em;
            max-width: 22ch;
            margin: 16px 0 20px;
            color: #211c1d;
          }
          .ref-article-lead {
            font-size: clamp(17px, 1.3vw, 21px);
            line-height: 1.7;
            color: #51463f;
            margin: 12px 0 0;
          }
          .ref-story-photo {
            width: 100%;
            max-height: 460px;
            object-fit: cover;
            border-radius: 16px;
            display: block;
          }
          .ref-reading {
            max-width: 750px;
            margin: 48px auto;
            padding-bottom: 46px;
            border-bottom: 1px solid #eadfe0;
          }
          .ref-reading p {
            font-size: clamp(17px, 1.3vw, 21px) !important;
            line-height: 1.7 !important;
            color: #51463f !important;
            margin: 12px 0 32px !important;
          }
          .ref-read-btn {
            display: inline-block;
            background: #e11024;
            color: #ffffff;
            padding: 14px 24px;
            border-radius: 7px;
            font-size: 16px;
            font-weight: 700;
            text-decoration: none;
          }
          .ref-read-btn:hover {
            background: #ac081b;
          }
          @media (max-width: 850px) {
            .ref-article-page {
              padding-top: calc(64px + 28px);
            }
          }
          @media (max-width: 760px) {
            .ref-article-head,
            .ref-reading {
              margin: 28px auto;
            }
            .ref-story-photo {
              height: 48vw;
              object-fit: cover;
            }
          }
        `}</style>

        <div>
          <Link href="/blog" className="ref-article-back">
            ← All articles
          </Link>

          <header className="ref-article-head">
            <small className="ref-article-eyebrow">
              {blog.keywords ? blog.keywords.split(",")[0]?.trim() : "CLASPO"}
            </small>
            <h1 className="ref-article-h1">{blog.title}</h1>
            {blog.metaDescription && (
              <p className="ref-article-lead">{blog.metaDescription}</p>
            )}
            {blog.publishDate && (
              <div style={{ fontSize: 13, color: "#70625a", marginTop: 12 }}>
                Published{" "}
                {new Date(blog.publishDate).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </div>
            )}
          </header>

          {isValidUrl(blog.imageUrl) && (
            <img src={blog.imageUrl} alt={blog.title} className="ref-story-photo" />
          )}

          <article className="ref-reading">
            {blog.content ? (
              renderContent(blog.content)
            ) : (
              <p style={{ color: "#70625a", fontStyle: "italic" }}>
                No content available for this post.
              </p>
            )}

            <div style={{ marginTop: 32 }}>
              <Link href="/products" className="ref-read-btn">
                Shop CLASPO Essentials →
              </Link>
            </div>
          </article>
        </div>
      </main>
    </>
  )
}
