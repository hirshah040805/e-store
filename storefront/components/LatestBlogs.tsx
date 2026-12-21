"use client"

import Link from "next/link"
import Image from "next/image"
import type { Blog } from "@/lib/sheets"

interface LatestBlogsProps {
  blogs?: Blog[]
}

const FALLBACK_BLOGS = [
  {
    title: "How to leave room in your suitcase for the trip home",
    slug: "how-to-free-up-closet-space-with-vacuum-storage-bags",
    imageUrl: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797847818/claspo/ref_migrated/life5.jpg",
    keywords: "Travel",
  },
  {
    title: "One cloth for the kitchen, one for the car",
    slug: "hard-water-bathroom-shower-filter-and-towel-care",
    imageUrl: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797846997/claspo/ref_migrated/life0.jpg",
    keywords: "Home care",
  },
  {
    title: "A driveway car wash from rinse to final buff",
    slug: "weekend-car-care-routine-with-microfiber-towels",
    imageUrl: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797847795/claspo/ref_migrated/life4.jpg",
    keywords: "Car care",
  },
]

function isValidImageUrl(url?: string | null): boolean {
  if (!url || url === "-") return false
  if (url.startsWith("/")) return true
  try {
    new URL(url)
    return true
  } catch {
    return false
  }
}

export default function LatestBlogs({ blogs = [] }: LatestBlogsProps) {
  const publishedBlogs = blogs.filter((b) => b.published !== false)
  const displayBlogs = publishedBlogs.length > 0 ? publishedBlogs.slice(0, 3) : FALLBACK_BLOGS

  return (
    <section id="blogFeed" style={{ background: "#ffffff", padding: "64px 0", borderTop: "1px solid #eadfe0" }}>
      <div className="W">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            marginBottom: 28,
          }}
        >
          <h2
            style={{
              fontSize: "clamp(24px, 3vw, 32px)",
              fontWeight: 800,
              color: "#211c1d",
              letterSpacing: "-0.02em",
              margin: 0,
            }}
          >
            From the blog
          </h2>

          <Link
            href="/blog"
            style={{
              fontSize: 14,
              fontWeight: 700,
              color: "#211c1d",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <span>View all articles</span>
            <span>&rarr;</span>
          </Link>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))",
            gap: 24,
          }}
        >
          {displayBlogs.map((blog, idx) => {
            const rawTag = blog.keywords ? blog.keywords.split(",")[0]?.trim() : "Home care"
            const img = isValidImageUrl(blog.imageUrl) ? blog.imageUrl! : FALLBACK_BLOGS[idx % 3].imageUrl
            return (
              <Link
                key={blog.slug || idx}
                href={`/blog/${blog.slug}`}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  textDecoration: "none",
                  color: "#211c1d",
                }}
              >
                <div
                  style={{
                    position: "relative",
                    width: "100%",
                    aspectRatio: "16 / 10",
                    borderRadius: 12,
                    overflow: "hidden",
                    background: "#fff8f8",
                    marginBottom: 14,
                  }}
                >
                  <Image
                    src={img}
                    alt={blog.title}
                    fill
                    unoptimized
                    sizes="(max-width: 768px) 100vw, 33vw"
                    style={{ objectFit: "cover" }}
                  />
                </div>

                <div
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    color: "#a5081a",
                    marginBottom: 6,
                  }}
                >
                  {rawTag}
                </div>

                <h3
                  style={{
                    fontSize: 18,
                    fontWeight: 800,
                    lineHeight: 1.3,
                    color: "#211c1d",
                    marginBottom: 10,
                  }}
                >
                  {blog.title}
                </h3>

                <span
                  style={{
                    fontSize: 13.5,
                    fontWeight: 700,
                    color: "#211c1d",
                    textDecoration: "underline",
                    textUnderlineOffset: "4px",
                  }}
                >
                  Read article ↗
                </span>
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}
