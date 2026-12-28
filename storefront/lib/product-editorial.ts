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
    demoVideo: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436200/claspo/films/CLASPO-Coral-Fleece-V2_9b8ac307.mp4",
    reels: [
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436330/claspo/films/fleece-kitchen-preview_0b9dff9e.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436334/claspo/films/fleece-kitchen_ee7dd294.mp4", label: "Kitchen & home shoot" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436342/claspo/films/fleece-set-preview_bc8dc7a8.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436346/claspo/films/fleece-set_2a88760d.mp4", label: "Behind the scenes" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436306/claspo/films/coral-fleece-preview_925db574.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436312/claspo/films/coral-fleece_cd574dea.mp4", label: "Home & car" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436187/claspo/films/CLASPO-Coral-Fleece-V2-0_8de33058.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436187/claspo/films/CLASPO-Coral-Fleece-V2-0_8de33058.mp4", label: "Dust the dash" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436190/claspo/films/CLASPO-Coral-Fleece-V2-1_6deb66dd.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436190/claspo/films/CLASPO-Coral-Fleece-V2-1_6deb66dd.mp4", label: "Wipe the counter" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436192/claspo/films/CLASPO-Coral-Fleece-V2-2_c6cf39d6.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436192/claspo/films/CLASPO-Coral-Fleece-V2-2_c6cf39d6.mp4", label: "Fold to a fresh side" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436240/claspo/films/CLASPO-Smart-Clean-V2-preview_d517c295.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436245/claspo/films/CLASPO-Smart-Clean-V2_e19bc67f.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436243/claspo/films/CLASPO-Smart-Clean-V2_56c09dbc.jpg", label: "Smart Clean" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436195/claspo/films/CLASPO-Coral-Fleece-V2-preview_72355dec.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436200/claspo/films/CLASPO-Coral-Fleece-V2_9b8ac307.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436198/claspo/films/CLASPO-Coral-Fleece-V2_8307781d.jpg", label: "Full demo · 15 sec" },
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
    demoVideo: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436245/claspo/films/CLASPO-Smart-Clean-V2_e19bc67f.mp4",
    reels: [
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436383/claspo/films/towel-wipe-preview_0726675a.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436388/claspo/films/towel-wipe_a4ddc41d.mp4", label: "Car & kitchen" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436372/claspo/films/towel-set-preview_fd3c40f8.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436376/claspo/films/towel-set_d0b05e95.mp4", label: "Behind the scenes" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436352/claspo/films/smart-clean-preview_9377353b.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436357/claspo/films/smart-clean_e8e0461e.mp4", label: "In the kitchen" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436232/claspo/films/CLASPO-Smart-Clean-V2-0_f33798c9.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436232/claspo/films/CLASPO-Smart-Clean-V2-0_f33798c9.mp4", label: "Streak-free" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436235/claspo/films/CLASPO-Smart-Clean-V2-1_8733b4ce.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436235/claspo/films/CLASPO-Smart-Clean-V2-1_8733b4ce.mp4", label: "Glass & steel" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436237/claspo/films/CLASPO-Smart-Clean-V2-2_68d4cae8.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436237/claspo/films/CLASPO-Smart-Clean-V2-2_68d4cae8.mp4", label: "320 GSM weave" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436195/claspo/films/CLASPO-Coral-Fleece-V2-preview_72355dec.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436200/claspo/films/CLASPO-Coral-Fleece-V2_9b8ac307.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436198/claspo/films/CLASPO-Coral-Fleece-V2_8307781d.jpg", label: "Coral Fleece" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436240/claspo/films/CLASPO-Smart-Clean-V2-preview_d517c295.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436245/claspo/films/CLASPO-Smart-Clean-V2_e19bc67f.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436243/claspo/films/CLASPO-Smart-Clean-V2_56c09dbc.jpg", label: "Full demo · 15 sec" },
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
    demoVideo: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436178/claspo/films/CLASPO-Car-Care-V2_a455e778.mp4",
    reels: [
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436165/claspo/films/CLASPO-Car-Care-V2-0_cd9bc218.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436165/claspo/films/CLASPO-Car-Care-V2-0_cd9bc218.mp4", label: "Foam wash" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436168/claspo/films/CLASPO-Car-Care-V2-1_7f785052.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436168/claspo/films/CLASPO-Car-Care-V2-1_7f785052.mp4", label: "Polish & shine" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436170/claspo/films/CLASPO-Car-Care-V2-2_db77f3d7.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436170/claspo/films/CLASPO-Car-Care-V2-2_db77f3d7.mp4", label: "Microfiber buff" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436240/claspo/films/CLASPO-Smart-Clean-V2-preview_d517c295.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436245/claspo/films/CLASPO-Smart-Clean-V2_e19bc67f.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436243/claspo/films/CLASPO-Smart-Clean-V2_56c09dbc.jpg", label: "Smart Clean" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436195/claspo/films/CLASPO-Coral-Fleece-V2-preview_72355dec.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436200/claspo/films/CLASPO-Coral-Fleece-V2_9b8ac307.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436198/claspo/films/CLASPO-Coral-Fleece-V2_8307781d.jpg", label: "Coral Fleece" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436261/claspo/films/CLASPO-Travel-Edition-V2-preview_8e0125cb.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436265/claspo/films/CLASPO-Travel-Edition-V2_5b2554fd.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436263/claspo/films/CLASPO-Travel-Edition-V2_65db82cb.jpg", label: "Travel Edition" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436280/claspo/films/CLASPO-Vacuum-Storage-V2-preview_8f75ef02.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436285/claspo/films/CLASPO-Vacuum-Storage-V2_3134b5a6.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436283/claspo/films/CLASPO-Vacuum-Storage-V2_aa5d4585.jpg", label: "Vacuum Storage" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436173/claspo/films/CLASPO-Car-Care-V2-preview_356bb446.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436178/claspo/films/CLASPO-Car-Care-V2_a455e778.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436176/claspo/films/CLASPO-Car-Care-V2_7c72b757.jpg", label: "Full demo · 15 sec" },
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
    demoVideo: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436223/claspo/films/CLASPO-Shower-Filter-V2_9f1488ee.mp4",
    reels: [
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436209/claspo/films/CLASPO-Shower-Filter-V2-0_5036b4b9.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436209/claspo/films/CLASPO-Shower-Filter-V2-0_5036b4b9.mp4", label: "Multi-stage" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436212/claspo/films/CLASPO-Shower-Filter-V2-1_a77107ac.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436212/claspo/films/CLASPO-Shower-Filter-V2-1_a77107ac.mp4", label: "Easy install" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436214/claspo/films/CLASPO-Shower-Filter-V2-2_9efcad7f.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436214/claspo/films/CLASPO-Shower-Filter-V2-2_9efcad7f.mp4", label: "Clean flow" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436195/claspo/films/CLASPO-Coral-Fleece-V2-preview_72355dec.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436200/claspo/films/CLASPO-Coral-Fleece-V2_9b8ac307.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436198/claspo/films/CLASPO-Coral-Fleece-V2_8307781d.jpg", label: "Coral Fleece" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436240/claspo/films/CLASPO-Smart-Clean-V2-preview_d517c295.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436245/claspo/films/CLASPO-Smart-Clean-V2_e19bc67f.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436243/claspo/films/CLASPO-Smart-Clean-V2_56c09dbc.jpg", label: "Smart Clean" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436280/claspo/films/CLASPO-Vacuum-Storage-V2-preview_8f75ef02.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436285/claspo/films/CLASPO-Vacuum-Storage-V2_3134b5a6.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436283/claspo/films/CLASPO-Vacuum-Storage-V2_aa5d4585.jpg", label: "Vacuum Storage" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436173/claspo/films/CLASPO-Car-Care-V2-preview_356bb446.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436178/claspo/films/CLASPO-Car-Care-V2_a455e778.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436176/claspo/films/CLASPO-Car-Care-V2_7c72b757.jpg", label: "Car Care Kit" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436216/claspo/films/CLASPO-Shower-Filter-V2-preview_9e25a641.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436223/claspo/films/CLASPO-Shower-Filter-V2_9f1488ee.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436219/claspo/films/CLASPO-Shower-Filter-V2_10ca70e9.jpg", label: "Full demo · 15 sec" },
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
    demoVideo: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436285/claspo/films/CLASPO-Vacuum-Storage-V2_3134b5a6.mp4",
    reels: [
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436294/claspo/films/bags-pack-preview_e53fe402.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436298/claspo/films/bags-pack_aba99afd.mp4", label: "Pack & compress" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436394/claspo/films/vacuum-bags-preview_7dc394ab.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436398/claspo/films/vacuum-bags_28fce223.mp4", label: "How to use" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436415/claspo/films/wardrobe-preview_c024245a.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436418/claspo/films/wardrobe_8a299998.mp4", label: "Wardrobe tidy" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436273/claspo/films/CLASPO-Vacuum-Storage-V2-0_72420f6f.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436273/claspo/films/CLASPO-Vacuum-Storage-V2-0_72420f6f.mp4", label: "Pack quilts" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436276/claspo/films/CLASPO-Vacuum-Storage-V2-1_22ddf4a0.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436276/claspo/films/CLASPO-Vacuum-Storage-V2-1_22ddf4a0.mp4", label: "Double-zip seal" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436278/claspo/films/CLASPO-Vacuum-Storage-V2-2_988874bb.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436278/claspo/films/CLASPO-Vacuum-Storage-V2-2_988874bb.mp4", label: "Hand pump" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436261/claspo/films/CLASPO-Travel-Edition-V2-preview_8e0125cb.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436265/claspo/films/CLASPO-Travel-Edition-V2_5b2554fd.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436263/claspo/films/CLASPO-Travel-Edition-V2_65db82cb.jpg", label: "Travel Edition" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436280/claspo/films/CLASPO-Vacuum-Storage-V2-preview_8f75ef02.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436285/claspo/films/CLASPO-Vacuum-Storage-V2_3134b5a6.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436283/claspo/films/CLASPO-Vacuum-Storage-V2_aa5d4585.jpg", label: "Full demo · 15 sec" },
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
    demoVideo: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436265/claspo/films/CLASPO-Travel-Edition-V2_5b2554fd.mp4",
    reels: [
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436253/claspo/films/CLASPO-Travel-Edition-V2-0_2738edad.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436253/claspo/films/CLASPO-Travel-Edition-V2-0_2738edad.mp4", label: "Fold & pack" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436255/claspo/films/CLASPO-Travel-Edition-V2-1_62dd586f.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436255/claspo/films/CLASPO-Travel-Edition-V2-1_62dd586f.mp4", label: "Compress" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436258/claspo/films/CLASPO-Travel-Edition-V2-2_4fcb3ca1.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436258/claspo/films/CLASPO-Travel-Edition-V2-2_4fcb3ca1.mp4", label: "Cabin ready" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436280/claspo/films/CLASPO-Vacuum-Storage-V2-preview_8f75ef02.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436285/claspo/films/CLASPO-Vacuum-Storage-V2_3134b5a6.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436283/claspo/films/CLASPO-Vacuum-Storage-V2_aa5d4585.jpg", label: "Vacuum Storage" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436195/claspo/films/CLASPO-Coral-Fleece-V2-preview_72355dec.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436200/claspo/films/CLASPO-Coral-Fleece-V2_9b8ac307.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436198/claspo/films/CLASPO-Coral-Fleece-V2_8307781d.jpg", label: "Coral Fleece" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436173/claspo/films/CLASPO-Car-Care-V2-preview_356bb446.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436178/claspo/films/CLASPO-Car-Care-V2_a455e778.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436176/claspo/films/CLASPO-Car-Care-V2_7c72b757.jpg", label: "Car Care Kit" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436240/claspo/films/CLASPO-Smart-Clean-V2-preview_d517c295.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436245/claspo/films/CLASPO-Smart-Clean-V2_e19bc67f.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436243/claspo/films/CLASPO-Smart-Clean-V2_56c09dbc.jpg", label: "Smart Clean" },
      { preview: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436261/claspo/films/CLASPO-Travel-Edition-V2-preview_8e0125cb.mp4", video: "https://res.cloudinary.com/kqy4zinu/video/upload/v1798436265/claspo/films/CLASPO-Travel-Edition-V2_5b2554fd.mp4", poster: "https://res.cloudinary.com/kqy4zinu/image/upload/v1798436263/claspo/films/CLASPO-Travel-Edition-V2_65db82cb.jpg", label: "Full demo · 15 sec" },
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
