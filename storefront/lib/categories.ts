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
    id: "cat_cleaning",
    name: "Cleaning",
    slug: "cleaning",
    description: "600 GSM Coral Fleece and 360 GSM Smart Clean microfiber cloths for home, glass, and car interiors.",
    imageUrl: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797846997/claspo/ref_migrated/life0.jpg",
    badge: "Microfiber",
    displayOrder: 1,
  },
  {
    id: "cat_storage",
    name: "Storage",
    slug: "storage",
    description: "Reusable vacuum storage bags with manual hand pump for bedding and seasonal clothes.",
    imageUrl: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797847162/claspo/ref_migrated/life2.jpg",
    badge: "Space Saver",
    displayOrder: 2,
  },
  {
    id: "cat_travel",
    name: "Travel",
    slug: "travel",
    description: "Travel Edition vacuum bags with hand pump and luggage tags for compact suitcase packing.",
    imageUrl: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797847818/claspo/ref_migrated/life5.jpg",
    badge: "Travel Ready",
    displayOrder: 3,
  },
  {
    id: "cat_bath",
    name: "Bath",
    slug: "bath",
    description: "Shower and tap water filter with replaceable sediment cartridge in matte black housing.",
    imageUrl: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797847768/claspo/ref_migrated/life3.jpg",
    badge: "Filtration",
    displayOrder: 4,
  },
  {
    id: "cat_car_care",
    name: "Car Care",
    slug: "car-care",
    description: "Complete Car Care Kit with car shampoo, polish, hand sprayer, and microfiber cloths.",
    imageUrl: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797847795/claspo/ref_migrated/life4.jpg",
    badge: "Auto Care",
    displayOrder: 5,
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
