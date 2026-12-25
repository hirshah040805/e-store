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
      return items.map((item) => {
        let safeHref = item.href || "/products"
        if (safeHref.startsWith("/products/") && products.length > 0) {
          const slugOrId = decodeURIComponent(safeHref.slice("/products/".length).split(/[?#]/)[0] || "")
          const exists = products.some(
            (p) =>
              p &&
              p.status !== "Inactive" &&
              (p.slug === slugOrId || p.handle === slugOrId || p.id === slugOrId || p.productId === slugOrId)
          )
          if (!exists) safeHref = "/products"
        }
        return {
          id: item.id,
          label: item.label,
          href: safeHref,
          img: item.imageUrl,
        }
      })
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
    </section>
  )
}
