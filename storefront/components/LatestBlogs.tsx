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

      <style jsx>{`
        .ref-blog-feed {
          background: #ffffff;
          padding: clamp(36px, 5vw, 84px) max(4.8%, calc((100vw - 1550px) / 2));
        }
        .ref-blog-line {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin: 42px 0 24px;
          gap: 18px;
        }
        .ref-blog-heading {
          font-size: clamp(26px, 2.3vw, 40px);
          letter-spacing: -0.035em;
          font-weight: 700;
          color: #211c1d;
          margin: 0;
        }
        .ref-blog-viewall {
          font-size: 15px;
          font-weight: 400;
          color: #211c1d;
          text-decoration: none;
          white-space: nowrap;
        }
        .ref-blog-viewall:hover {
          color: #ac081b;
        }
        .ref-story-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 44px 2vw;
        }
        .ref-story-card {
          display: flex;
          flex-direction: column;
          padding: 0;
          border: none;
          background: transparent;
          text-decoration: none;
          color: #211c1d;
          transition: color 0.15s ease;
        }
        .ref-story-card:hover {
          color: #ac081b;
        }
        .ref-story-img {
          width: 100%;
          aspect-ratio: 1.5;
          object-fit: cover;
          border-radius: 12px;
          margin-bottom: 20px;
          display: block;
          background: #fff8f8;
        }
        .ref-story-tag {
          font-size: 12px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.13em;
          color: #a5081a;
          line-height: 16px;
        }
        .ref-story-title {
          font-size: clamp(21px, 1.9vw, 34px);
          font-weight: 700;
          line-height: 1.08;
          letter-spacing: -0.045em;
          color: inherit;
          margin: 10px 0 20px;
        }
        .ref-story-cta {
          font-size: 14px;
          font-weight: 700;
          border-bottom: 1px solid currentColor;
          align-self: flex-start;
          margin-top: auto;
          line-height: 18px;
        }
        @media (max-width: 760px) {
          .ref-blog-line {
            margin: 28px 0 17px;
            gap: 16px;
            flex-wrap: wrap;
          }
          .ref-story-grid {
            display: flex;
            overflow-x: auto;
            scroll-snap-type: x mandatory;
            gap: 16px;
            padding-bottom: 16px;
            scrollbar-width: none;
          }
          .ref-story-grid::-webkit-scrollbar {
            display: none;
          }
          .ref-story-card {
            flex: 0 0 75%;
            scroll-snap-align: start;
          }
        }
        @media (max-width: 540px) {
          .ref-story-img {
            margin-bottom: 14px;
          }
        }
      `}</style>
    </section>
  )
}
