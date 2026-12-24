"use client"

import Link from "next/link"
import Image from "next/image"
import { useMemo } from "react"
import type { Product } from "@/lib/sheets"
import type { ShopByProductData } from "@/lib/db/manage-sections"

interface CategoryShowcaseProps {
  products?: Product[]
  items?: ShopByProductData[]
}

const REF_SHORTCUTS = [
  {
    label: "Coral Fleece",
    slug: "coral-fleece",
    img: "https://res.cloudinary.com/kqy4zinu/image/upload/f_auto,q_auto,w_360/v1798029598/claspo/in-action/coral-fleece-lifestyle.jpg",
    fallbackHref: "/products/coral-fleece",
  },
  {
    label: "Vacuum Bags",
    slug: "vacuum-storage-bags",
    img: "https://res.cloudinary.com/kqy4zinu/image/upload/f_auto,q_auto,w_360/v1798029600/claspo/in-action/vacuum-storage-bags-lifestyle.jpg",
    fallbackHref: "/products?category=Storage",
  },
  {
    label: "Travel Edition",
    slug: "travel-edition",
    img: "https://res.cloudinary.com/kqy4zinu/image/upload/f_auto,q_auto,w_360/v1798029602/claspo/in-action/travel-edition-lifestyle.jpg",
    fallbackHref: "/products/travel-edition",
  },
  {
    label: "Shower Filter",
    slug: "shower-tap-filter",
    img: "https://res.cloudinary.com/kqy4zinu/image/upload/f_auto,q_auto,w_360/v1798029600/claspo/in-action/shower-tap-filter-lifestyle.jpg",
    fallbackHref: "/products/shower-tap-filter",
  },
  {
    label: "Smart Clean",
    slug: "smart-clean-towels",
    img: "https://res.cloudinary.com/kqy4zinu/image/upload/f_auto,q_auto,w_360/v1798029599/claspo/in-action/smart-clean-towels-lifestyle.jpg",
    fallbackHref: "/products?category=Cleaning",
  },
  {
    label: "Car Care Kit",
    slug: "car-care-kit",
    img: "https://res.cloudinary.com/kqy4zinu/image/upload/f_auto,q_auto,w_360/v1798029601/claspo/in-action/car-care-kit-lifestyle.jpg",
    fallbackHref: "/products/car-care-kit",
  },
]

export default function CategoryShowcase({ products = [], items }: CategoryShowcaseProps) {
  const shortcuts = useMemo(() => {
    if (items !== undefined) {
      return items.map((item) => ({
        id: item.id,
        label: item.label,
        href: item.href || "/products",
        img: item.imageUrl,
      }))
    }

    return REF_SHORTCUTS.map((ref) => {
      const matched = products.find(
        (p) =>
          p.handle === ref.slug ||
          p.slug === ref.slug ||
          p.name.toLowerCase().includes(ref.label.toLowerCase())
      )
      return {
        id: ref.slug,
        label: ref.label,
        href: matched ? `/products/${encodeURIComponent(matched.handle || matched.slug || matched.id)}` : ref.fallbackHref,
        img: ref.img,
      }
    })
  }, [products, items])

  if (shortcuts.length === 0) return null

  return (
    <section id="shortcuts" className="ref-shortcuts">
      <div className="ref-shortcuts-inner">
        <h2 className="ref-shortcuts-title">Shop by Product</h2>

        <div id="visual" className="ref-visual-row">
          {shortcuts.map((item) => (
            <Link key={item.id} href={item.href} className="ref-visual-item">
              <div className="ref-visual-circle">
                <img
                  src={item.img}
                  alt={item.label}
                  loading="lazy"
                  decoding="async"
                  className="ref-visual-img"
                />
              </div>
              <span className="ref-visual-label">{item.label}</span>
            </Link>
          ))}
        </div>
      </div>

      <style jsx>{`
        .ref-shortcuts {
          background: #ffffff;
          padding: 32px max(4.8%, calc((100vw - 1550px) / 2)) 35px;
        }
        .ref-shortcuts-inner {
          width: 100%;
        }
        .ref-shortcuts-title {
          text-align: center;
          font-size: clamp(22px, 2.8vw, 30px);
          font-weight: 800;
          letter-spacing: -0.02em;
          color: #211c1d;
          margin: 0;
        }
        .ref-visual-row {
          max-width: 1160px;
          margin: 24px auto 0;
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 14px;
        }
        .ref-visual-item {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-start;
          gap: 12px;
          width: clamp(96px, 10vw, 164px);
          text-align: center;
          text-decoration: none;
          color: #211c1d;
        }
        .ref-visual-circle {
          position: relative;
          width: 100%;
          aspect-ratio: 1 / 1;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          padding: 4px;
          border: 1px solid #e9dcd4;
          background: #ffffff;
          overflow: hidden;
          box-sizing: border-box;
          transition: transform 0.25s ease, border-color 0.25s ease;
        }
        .ref-visual-item:hover .ref-visual-circle {
          transform: translateY(-4px);
          border-color: #e11024;
        }
        .ref-visual-img {
          width: 100%;
          height: 100%;
          border-radius: 50%;
          object-fit: cover;
          object-position: center;
          display: block;
        }
        .ref-visual-label {
          display: block;
          width: 100%;
          text-align: center;
          font-size: 16px;
          font-weight: 700;
          color: #211c1d;
          line-height: 1.25;
          overflow-wrap: break-word;
        }
        @media (max-width: 850px) {
          .ref-shortcuts {
            padding: 23px 4% 26px;
          }
          .ref-visual-row {
            margin: 16px auto 0;
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 16px 5px;
            align-items: start;
            justify-items: center;
          }
          .ref-visual-item {
            width: min(25vw, 118px);
            gap: 8px;
          }
          .ref-visual-circle {
            width: 100%;
            aspect-ratio: 1 / 1;
            padding: 3px;
          }
          .ref-visual-label {
            width: 100%;
            font-size: 13px;
          }
        }
      `}</style>
    </section>
  )
}
