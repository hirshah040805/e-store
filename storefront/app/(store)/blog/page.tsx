/**
 * @file app/(store)/blog/page.tsx
 * @description Public blog listing page — Server Component.
 *   Fetches all published blog posts from Google Sheets via getBlogs(true)
 *   and renders them as a responsive card grid with cover image, keyword
 *   tags, excerpt, and publish date.
 *
 *   Revalidates every 3600 seconds (1 hour) via Next.js ISR.
 *   Card hover animations are handled via a scoped CSS rule (no client JS
 *   needed, keeps the component as a Server Component for SEO).
 *
 * @owner Heet-P
 * @lastModified May 16, 2026
 */

import { getBlogs } from "@/lib/sheets"
import Link from "next/link"
import Image from "next/image"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Blog — Home Care, Storage & Product Guides | CLASPO",
  description: "Practical home storage, bathroom filtration, towel care, and vehicle cleaning guides from CLASPO.",
}

export const revalidate = 3600

function isValidUrl(url: string) {
  if (!url || url === "-") return false
  if (url.startsWith("/")) return true
  try { new URL(url); return true } catch { return false }
}

export default async function BlogListPage() {
  const blogs = await getBlogs(true) // published only

  return (
    <main className="ref-journal">
      <style>{`
        .ref-journal {
          min-height: 100vh;
          background: #ffffff;
          padding: calc(76px + clamp(36px, 5vw, 84px)) max(4.8%, calc((100vw - 1550px) / 2)) clamp(36px, 5vw, 84px);
        }
        .ref-journal-eyebrow {
          display: block;
          font-size: 12px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.13em;
          color: #a5081a;
          line-height: 16px;
        }
        .ref-journal-h1 {
          font-size: clamp(38px, 4.4vw, 76px);
          line-height: 1.08;
          letter-spacing: -0.045em;
          max-width: 22ch;
          margin: 16px 0 36px;
          font-weight: 700;
          color: #211c1d;
        }
        .ref-journal-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 44px 2vw;
        }
        .ref-journal-card {
          display: flex;
          flex-direction: column;
          padding: 0;
          border: none;
          background: transparent;
          text-decoration: none;
          color: #211c1d;
          transition: color 0.15s ease;
        }
        .ref-journal-card:hover {
          color: #ac081b;
        }
        .ref-journal-img {
          width: 100%;
          aspect-ratio: 1.5;
          object-fit: cover;
          border-radius: 12px;
          margin-bottom: 20px;
          display: block;
          background: #fff8f8;
        }
        .ref-journal-tag {
          font-size: 12px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.13em;
          color: #a5081a;
          line-height: 16px;
        }
        .ref-journal-title {
          font-size: clamp(21px, 1.9vw, 34px);
          font-weight: 700;
          line-height: 1.08;
          letter-spacing: -0.045em;
          color: inherit;
          margin: 10px 0 20px;
        }
        .ref-journal-cta {
          font-size: 14px;
          font-weight: 700;
          border-bottom: 1px solid currentColor;
          align-self: flex-start;
          margin-top: auto;
          line-height: 18px;
        }
        @media (max-width: 850px) {
          .ref-journal {
            padding-top: calc(64px + 36px);
          }
        }
        @media (max-width: 760px) {
          .ref-journal-grid {
            grid-template-columns: 1fr 1fr;
            gap: 28px 16px;
          }
        }
        @media (max-width: 540px) {
          .ref-journal-grid {
            grid-template-columns: 1fr;
          }
          .ref-journal-img {
            margin-bottom: 14px;
          }
        }
      `}</style>

      <div>
        <small className="ref-journal-eyebrow">CLASPO / Blog</small>
        <h1 className="ref-journal-h1">Everyday guides</h1>

        {blogs.length === 0 ? (
          <div style={{
            textAlign: "center", padding: "80px 0", color: "var(--text2)",
            background: "var(--cBg)", borderRadius: "var(--rL)", border: "1px solid var(--bd)",
          }}>
            <p style={{ fontSize: 18 }}>No blog posts yet. Check back soon!</p>
          </div>
        ) : (
          <div className="ref-journal-grid">
            {blogs.map((blog) => {
              const rawTag = blog.keywords ? blog.keywords.split(",")[0]?.trim() : "Home care"
              return (
                <Link key={blog.slug} href={`/blog/${blog.slug}`} className="ref-journal-card">
                  {isValidUrl(blog.imageUrl) ? (
                    <img src={blog.imageUrl} alt={blog.title} className="ref-journal-img" />
                  ) : (
                    <div className="ref-journal-img" style={{ display: "flex", alignItems: "center", justifyContent: "center", background: "#fff8f8" }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: "#70625a" }}>CLASPO</span>
                    </div>
                  )}
                  <small className="ref-journal-tag">{rawTag}</small>
                  <h2 className="ref-journal-title">{blog.title}</h2>
                  <span className="ref-journal-cta">Read article ↗</span>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}
