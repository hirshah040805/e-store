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
    <section id="blogFeed" className="ref-blog-feed">
      <div className="ref-blog-line">
        <h2 className="ref-blog-heading">From the blog</h2>
        <Link href="/blog" className="ref-blog-viewall">
          View all articles &rarr;
        </Link>
      </div>

      <div className="ref-story-grid">
        {displayBlogs.map((blog, idx) => {
          const rawTag = blog.keywords ? blog.keywords.split(",")[0]?.trim() : "Home care"
          const img = isValidImageUrl(blog.imageUrl) ? blog.imageUrl! : FALLBACK_BLOGS[idx % 3].imageUrl
          return (
            <Link key={blog.slug || idx} href={`/blog/${blog.slug}`} className="ref-story-card">
              <img src={img} alt={blog.title} className="ref-story-img" />
              <small className="ref-story-tag">{rawTag}</small>
              <h3 className="ref-story-title">{blog.title}</h3>
              <span className="ref-story-cta">Read article ↗</span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
