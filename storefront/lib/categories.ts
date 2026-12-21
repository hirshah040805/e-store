export interface Category {
  id: string
  name: string
  slug: string
  description?: string
  imageUrl?: string
  badge?: string
  displayOrder?: number
}

export const DEFAULT_CLASPO_CATEGORIES: Category[] = [
  {
    id: "cat_storage_organization",
    name: "Storage & Organization",
    slug: "storage-organization",
    description:
      "Airtight, reusable vacuum storage bags with pump to compress blankets, winterwear, and seasonal clothes cleanly.",
    imageUrl: "https://m.media-amazon.com/images/I/51k7Ak36HRL._SL1000_.jpg",
    badge: "4x Space Saver",
    displayOrder: 1,
  },
  {
    id: "cat_home_wall_organization",
    name: "Home & Wall Organization",
    slug: "home-wall-organization",
    description:
      "Heavy-duty waterproof self-adhesive wall hooks and transparent nail hooks for damage-free, no-drill mounting.",
    imageUrl: "https://m.media-amazon.com/images/I/615AIf-hmXL._SL1500_.jpg",
    badge: "No-Drill Mount",
    displayOrder: 2,
  },
  {
    id: "cat_cleaning_car_care",
    name: "Cleaning & Car Care",
    slug: "cleaning-car-care",
    description:
      "Plush 340 GSM lint-free and streak-free microfiber cleaning cloths for cars, bikes, glass, and kitchen surfaces.",
    imageUrl: "https://m.media-amazon.com/images/I/71qMAiNO4KL._SL1500_.jpg",
    badge: "340 GSM Microfiber",
    displayOrder: 3,
  },
]

export const DEFAULT_CATEGORY_NAMES = DEFAULT_CLASPO_CATEGORIES.map((c) => c.name)

export function slugifyCategory(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}
