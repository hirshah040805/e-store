export interface ProductReelItem {
  preview: string
  video: string
  poster?: string
  label?: string
}

export interface ProductEditorialData {
  features: { label: string }[]
  inTheBox: string
  deepDiveTitle: string
  deepDiveBody: string
  deepDiveCaptions: [string, string, string]
  blogHeadline: string
  demoVideo: string
  reels: ProductReelItem[]
  faqs: { q: string; a: string }[]
}

const EDITORIAL_BY_HANDLE: Record<string, ProductEditorialData> = {
  "coral-fleece": {
    features: [
      { label: "600 GSM" },
      { label: "40 × 60 cm" },
      { label: "Two colours" },
      { label: "Home & car" },
    ],
    inTheBox: "Two 40 × 60 cm cloths in blue and lilac",
    deepDiveTitle: "One colour for each space.",
    deepDiveBody:
      "Keep blue in the glove box and lilac in the kitchen. With a dedicated cloth in each space, it's easy to keep the two jobs separate.",
    deepDiveCaptions: ["Dust the dash", "Wipe the counter", "Fold to a fresh side"],
    blogHeadline: "One cloth for the kitchen, one for the car",
    demoVideo: "/films/CLASPO-Coral-Fleece-V2.mp4",
    reels: [
      { preview: "/films/fleece-kitchen-preview.mp4", video: "/films/fleece-kitchen.mp4", label: "Kitchen & home shoot" },
      { preview: "/films/fleece-set-preview.mp4", video: "/films/fleece-set.mp4", label: "Behind the scenes" },
      { preview: "/films/coral-fleece-preview.mp4", video: "/films/coral-fleece.mp4", label: "Home & car" },
      { preview: "/films/CLASPO-Coral-Fleece-V2-0.mp4", video: "/films/CLASPO-Coral-Fleece-V2-0.mp4", label: "Dust the dash" },
      { preview: "/films/CLASPO-Coral-Fleece-V2-1.mp4", video: "/films/CLASPO-Coral-Fleece-V2-1.mp4", label: "Wipe the counter" },
      { preview: "/films/CLASPO-Coral-Fleece-V2-2.mp4", video: "/films/CLASPO-Coral-Fleece-V2-2.mp4", label: "Fold to a fresh side" },
      { preview: "/films/CLASPO-Smart-Clean-V2-preview.mp4", video: "/films/CLASPO-Smart-Clean-V2.mp4", poster: "/films/CLASPO-Smart-Clean-V2.jpg", label: "Smart Clean" },
      { preview: "/films/CLASPO-Coral-Fleece-V2-preview.mp4", video: "/films/CLASPO-Coral-Fleece-V2.mp4", poster: "/films/CLASPO-Coral-Fleece-V2.jpg", label: "Full demo · 15 sec" },
    ],
    faqs: [
      {
        q: "How does Coral Fleece compare with Smart Clean?",
        a: "Coral Fleece is a thicker 600 GSM plush velvet microfiber (40 × 60 cm, pack of 2) ideal for dashboards, larger surfaces, and gentle buffing, while Smart Clean is 320 GSM (40 × 40 cm, pack of 4) for everyday glass, kitchen, and quick wipe-downs.",
      },
      {
        q: "What comes in the box?",
        a: "Two 40 × 60 cm 600 GSM velvet microfiber cloths — one in blue and one in lilac.",
      },
      {
        q: "How do I use it?",
        a: "Use dry for dusting dashboards and electronics, or slightly damp for kitchen counters and interior trims. Fold into quarters to get 8 clean wiping sides per cloth.",
      },
      {
        q: "How should I wash the cloths?",
        a: "Machine or hand wash in cool to lukewarm water with mild liquid detergent. Avoid fabric softeners and bleach, and air dry.",
      },
    ],
  },
  "smart-clean-towels": {
    features: [
      { label: "320 GSM" },
      { label: "40 × 40 cm" },
      { label: "Pack of 4" },
      { label: "Lint-free" },
    ],
    inTheBox: "Four 40 × 40 cm charcoal microfiber towels",
    deepDiveTitle: "Streak-free across every room.",
    deepDiveBody:
      "Fine 320 GSM split microfiber lifts dust, fingerprints, and spills without leaving lint or water marks on glass, steel, or screens.",
    deepDiveCaptions: ["Streak-free glass", "Kitchen & appliances", "Quick dry weave"],
    blogHeadline: "Four towels, zero streaks around the home",
    demoVideo: "/films/CLASPO-Smart-Clean-V2.mp4",
    reels: [
      { preview: "/films/towel-wipe-preview.mp4", video: "/films/towel-wipe.mp4", label: "Car & kitchen" },
      { preview: "/films/towel-set-preview.mp4", video: "/films/towel-set.mp4", label: "Behind the scenes" },
      { preview: "/films/smart-clean-preview.mp4", video: "/films/smart-clean.mp4", label: "In the kitchen" },
      { preview: "/films/CLASPO-Smart-Clean-V2-0.mp4", video: "/films/CLASPO-Smart-Clean-V2-0.mp4", label: "Streak-free" },
      { preview: "/films/CLASPO-Smart-Clean-V2-1.mp4", video: "/films/CLASPO-Smart-Clean-V2-1.mp4", label: "Glass & steel" },
      { preview: "/films/CLASPO-Smart-Clean-V2-2.mp4", video: "/films/CLASPO-Smart-Clean-V2-2.mp4", label: "320 GSM weave" },
      { preview: "/films/CLASPO-Coral-Fleece-V2-preview.mp4", video: "/films/CLASPO-Coral-Fleece-V2.mp4", poster: "/films/CLASPO-Coral-Fleece-V2.jpg", label: "Coral Fleece" },
      { preview: "/films/CLASPO-Smart-Clean-V2-preview.mp4", video: "/films/CLASPO-Smart-Clean-V2.mp4", poster: "/films/CLASPO-Smart-Clean-V2.jpg", label: "Full demo · 15 sec" },
    ],
    faqs: [
      {
        q: "What comes in the box?",
        a: "Four 40 × 40 cm 320 GSM lint-free microfiber towels.",
      },
      {
        q: "Are they safe for TV screens and mirrors?",
        a: "Yes — the ultra-fine microfiber weave cleans glass, mirrors, stainless steel, and displays without scratching.",
      },
    ],
  },
  "car-care-kit": {
    features: [
      { label: "Wash + Polish" },
      { label: "Foam Sprayer" },
      { label: "3 Microfibers" },
      { label: "Carry Case" },
    ],
    inTheBox: "Car Shampoo, Car Polish, Foam Pump Sprayer & 3 Microfiber Cloths in a hard carry case",
    deepDiveTitle: "Clean, protect, and shine in one kit.",
    deepDiveBody:
      "Everything you need for a weekend wash and interior refresh — from thick foam application to streak-free buffing.",
    deepDiveCaptions: ["Rich foam wash", "Deep gloss polish", "Zero-swirl buffing"],
    blogHeadline: "A complete wash & shine routine at home",
    demoVideo: "/films/CLASPO-Car-Care-V2.mp4",
    reels: [
      { preview: "/films/CLASPO-Car-Care-V2-0.mp4", video: "/films/CLASPO-Car-Care-V2-0.mp4", label: "Foam wash" },
      { preview: "/films/CLASPO-Car-Care-V2-1.mp4", video: "/films/CLASPO-Car-Care-V2-1.mp4", label: "Polish & shine" },
      { preview: "/films/CLASPO-Car-Care-V2-2.mp4", video: "/films/CLASPO-Car-Care-V2-2.mp4", label: "Microfiber buff" },
      { preview: "/films/CLASPO-Smart-Clean-V2-preview.mp4", video: "/films/CLASPO-Smart-Clean-V2.mp4", poster: "/films/CLASPO-Smart-Clean-V2.jpg", label: "Smart Clean" },
      { preview: "/films/CLASPO-Coral-Fleece-V2-preview.mp4", video: "/films/CLASPO-Coral-Fleece-V2.mp4", poster: "/films/CLASPO-Coral-Fleece-V2.jpg", label: "Coral Fleece" },
      { preview: "/films/CLASPO-Travel-Edition-V2-preview.mp4", video: "/films/CLASPO-Travel-Edition-V2.mp4", poster: "/films/CLASPO-Travel-Edition-V2.jpg", label: "Travel Edition" },
      { preview: "/films/CLASPO-Vacuum-Storage-V2-preview.mp4", video: "/films/CLASPO-Vacuum-Storage-V2.mp4", poster: "/films/CLASPO-Vacuum-Storage-V2.jpg", label: "Vacuum Storage" },
      { preview: "/films/CLASPO-Car-Care-V2-preview.mp4", video: "/films/CLASPO-Car-Care-V2.mp4", poster: "/films/CLASPO-Car-Care-V2.jpg", label: "Full demo · 15 sec" },
    ],
    faqs: [
      {
        q: "What comes in the box?",
        a: "Car Shampoo, Car Polish, pressurized Foam Pump Sprayer, and 3 microfiber cloths packed in a zippered carry case.",
      },
      {
        q: "Is it safe for ceramic-coated or matte cars?",
        a: "The pH-balanced shampoo is gentle on clear coats and waxes. Test polish on a small inconspicuous area first.",
      },
    ],
  },
  "shower-tap-filter": {
    features: [
      { label: "Multi-Stage" },
      { label: "Universal Fit" },
      { label: "Tool-Free" },
      { label: "Hard Water" },
    ],
    inTheBox: "Cube of Clarity Filter Unit, Replaceable Cartridge & Universal Thread Adapter",
    deepDiveTitle: "Cleaner water, healthier skin & hair.",
    deepDiveBody:
      "Multi-stage filtration helps reduce chlorine, sediments, and hard-water harshness right at your shower or tap.",
    deepDiveCaptions: ["Sediment & chlorine filter", "Fits standard 1/2\" threads", "2-minute DIY install"],
    blogHeadline: "Why hard water affects hair & skin — and how to fix it",
    demoVideo: "/films/CLASPO-Shower-Filter-V2.mp4",
    reels: [
      { preview: "/films/CLASPO-Shower-Filter-V2-0.mp4", video: "/films/CLASPO-Shower-Filter-V2-0.mp4", label: "Multi-stage" },
      { preview: "/films/CLASPO-Shower-Filter-V2-1.mp4", video: "/films/CLASPO-Shower-Filter-V2-1.mp4", label: "Easy install" },
      { preview: "/films/CLASPO-Shower-Filter-V2-2.mp4", video: "/films/CLASPO-Shower-Filter-V2-2.mp4", label: "Clean flow" },
      { preview: "/films/CLASPO-Coral-Fleece-V2-preview.mp4", video: "/films/CLASPO-Coral-Fleece-V2.mp4", poster: "/films/CLASPO-Coral-Fleece-V2.jpg", label: "Coral Fleece" },
      { preview: "/films/CLASPO-Smart-Clean-V2-preview.mp4", video: "/films/CLASPO-Smart-Clean-V2.mp4", poster: "/films/CLASPO-Smart-Clean-V2.jpg", label: "Smart Clean" },
      { preview: "/films/CLASPO-Vacuum-Storage-V2-preview.mp4", video: "/films/CLASPO-Vacuum-Storage-V2.mp4", poster: "/films/CLASPO-Vacuum-Storage-V2.jpg", label: "Vacuum Storage" },
      { preview: "/films/CLASPO-Car-Care-V2-preview.mp4", video: "/films/CLASPO-Car-Care-V2.mp4", poster: "/films/CLASPO-Car-Care-V2.jpg", label: "Car Care Kit" },
      { preview: "/films/CLASPO-Shower-Filter-V2-preview.mp4", video: "/films/CLASPO-Shower-Filter-V2.mp4", poster: "/films/CLASPO-Shower-Filter-V2.jpg", label: "Full demo · 15 sec" },
    ],
    faqs: [
      {
        q: "Does it fit standard Indian showers and taps?",
        a: "Yes, it fits standard 1/2-inch shower arms and includes adapters for common tap threads with tool-free installation.",
      },
      {
        q: "How often should I replace the cartridge?",
        a: "Typically every 4–6 months depending on water hardness and daily usage.",
      },
    ],
  },
  "vacuum-storage-bags": {
    features: [
      { label: "Up to 80% Space" },
      { label: "Hand Pump" },
      { label: "Double-Zip" },
      { label: "Airtight Valve" },
    ],
    inTheBox: "5 Heavy-Duty Vacuum Storage Bags + Hand Pump",
    deepDiveTitle: "Reclaim your wardrobe & under-bed space.",
    deepDiveBody:
      "Compress bulky quilts, winter jackets, and seasonal bedding in seconds while keeping moisture, dust, and insects out.",
    deepDiveCaptions: ["Pack bulky quilts", "Seal double-zip", "Pump out air in seconds"],
    blogHeadline: "How to store winter quilts without losing wardrobe space",
    demoVideo: "/films/CLASPO-Vacuum-Storage-V2.mp4",
    reels: [
      { preview: "/films/bags-pack-preview.mp4", video: "/films/bags-pack.mp4", label: "Pack & compress" },
      { preview: "/films/vacuum-bags-preview.mp4", video: "/films/vacuum-bags.mp4", label: "How to use" },
      { preview: "/films/wardrobe-preview.mp4", video: "/films/wardrobe.mp4", label: "Wardrobe tidy" },
      { preview: "/films/CLASPO-Vacuum-Storage-V2-0.mp4", video: "/films/CLASPO-Vacuum-Storage-V2-0.mp4", label: "Pack quilts" },
      { preview: "/films/CLASPO-Vacuum-Storage-V2-1.mp4", video: "/films/CLASPO-Vacuum-Storage-V2-1.mp4", label: "Double-zip seal" },
      { preview: "/films/CLASPO-Vacuum-Storage-V2-2.mp4", video: "/films/CLASPO-Vacuum-Storage-V2-2.mp4", label: "Hand pump" },
      { preview: "/films/CLASPO-Travel-Edition-V2-preview.mp4", video: "/films/CLASPO-Travel-Edition-V2.mp4", poster: "/films/CLASPO-Travel-Edition-V2.jpg", label: "Travel Edition" },
      { preview: "/films/CLASPO-Vacuum-Storage-V2-preview.mp4", video: "/films/CLASPO-Vacuum-Storage-V2.mp4", poster: "/films/CLASPO-Vacuum-Storage-V2.jpg", label: "Full demo · 15 sec" },
    ],
    faqs: [
      {
        q: "Do I need a vacuum cleaner to use these bags?",
        a: "No — a hand pump is included in the box, and the valve also works with any standard household vacuum hose.",
      },
      {
        q: "Are the bags reusable?",
        a: "Yes, the thick PA+PE film and double-zip seal are designed for repeated seasonal reuse.",
      },
    ],
  },
  "travel-edition": {
    features: [
      { label: "5 Travel Bags" },
      { label: "Hand Pump" },
      { label: "Carry-On Fit" },
      { label: "Airtight" },
    ],
    inTheBox: "5 Travel-Sized Compression Bags + Compact Hand Pump",
    deepDiveTitle: "Pack twice as much in one cabin bag.",
    deepDiveBody:
      "Designed for suitcases and backpacks, these compact compression bags flatten clothes and keep clean and worn items separated.",
    deepDiveCaptions: ["Fold & load", "Zip tight", "Compress for cabin luggage"],
    blogHeadline: "Pack lighter and smarter for every trip",
    demoVideo: "/films/CLASPO-Travel-Edition-V2.mp4",
    reels: [
      { preview: "/films/CLASPO-Travel-Edition-V2-0.mp4", video: "/films/CLASPO-Travel-Edition-V2-0.mp4", label: "Fold & pack" },
      { preview: "/films/CLASPO-Travel-Edition-V2-1.mp4", video: "/films/CLASPO-Travel-Edition-V2-1.mp4", label: "Compress" },
      { preview: "/films/CLASPO-Travel-Edition-V2-2.mp4", video: "/films/CLASPO-Travel-Edition-V2-2.mp4", label: "Cabin ready" },
      { preview: "/films/CLASPO-Vacuum-Storage-V2-preview.mp4", video: "/films/CLASPO-Vacuum-Storage-V2.mp4", poster: "/films/CLASPO-Vacuum-Storage-V2.jpg", label: "Vacuum Storage" },
      { preview: "/films/CLASPO-Coral-Fleece-V2-preview.mp4", video: "/films/CLASPO-Coral-Fleece-V2.mp4", poster: "/films/CLASPO-Coral-Fleece-V2.jpg", label: "Coral Fleece" },
      { preview: "/films/CLASPO-Car-Care-V2-preview.mp4", video: "/films/CLASPO-Car-Care-V2.mp4", poster: "/films/CLASPO-Car-Care-V2.jpg", label: "Car Care Kit" },
      { preview: "/films/CLASPO-Smart-Clean-V2-preview.mp4", video: "/films/CLASPO-Smart-Clean-V2.mp4", poster: "/films/CLASPO-Smart-Clean-V2.jpg", label: "Smart Clean" },
      { preview: "/films/CLASPO-Travel-Edition-V2-preview.mp4", video: "/films/CLASPO-Travel-Edition-V2.mp4", poster: "/films/CLASPO-Travel-Edition-V2.jpg", label: "Full demo · 15 sec" },
    ],
    faqs: [
      {
        q: "Will these fit in a standard cabin trolley?",
        a: "Yes — the travel edition sizes are tailored for cabin suitcases, duffels, and backpacks.",
      },
    ],
  },
}

export function getProductEditorial(handle?: string, name?: string): ProductEditorialData | null {
  const h = (handle || "").toLowerCase()
  const n = (name || "").toLowerCase()
  for (const [key, data] of Object.entries(EDITORIAL_BY_HANDLE)) {
    if (h.includes(key) || n.includes(key.replace(/-/g, " "))) {
      return data
    }
  }
  return null
}
