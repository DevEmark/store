/**
 * E-MARK catalog — types, pure helpers, and the seed data.
 *
 * The live catalog now comes from Postgres (see ./catalog-db and
 * supabase/migrations/0002_catalog.sql). What is left here is the shape every
 * surface agrees on, the helpers that need no database, and the seed the store
 * falls back to when no connection is configured — which is also what was
 * loaded into the commerce core in the first place.
 *
 * This module must stay free of server-only imports: client components import
 * the types and helpers below.
 */

export interface Category {
  slug: string;
  name: string;
  blurb: string;
  /** representative image for category tiles */
  image: string;
}

export interface Brand {
  slug: string;
  name: string;
}

export interface Variant {
  sku: string;
  /** short label for the variant picker, e.g. "256GB" */
  label: string;
  attributes: Record<string, string>;
  /** retail price in kwacha (as listed on emarkzm.com) */
  rrp: number;
  /** business trade price in kwacha */
  trade: number;
  stock: number;
}

export interface Product {
  slug: string;
  brand: string;
  category: string;
  name: string;
  tagline: string;
  description: string;
  badge?: "New" | "Best seller" | "Bulk favourite";
  image: string;
  specs: [string, string][];
  variants: Variant[];
}

/** business rate: retail less ~9%, rounded to the nearest 10 kwacha */
const trade = (rrp: number, pct = 0.09) => Math.round((rrp * (1 - pct)) / 10) * 10;

export const SEED_CATEGORIES: Category[] = [
  { slug: "phones", name: "Phones", blurb: "iPhone · Galaxy · Pixel", image: "/products/iphone-17.jpeg" },
  { slug: "computers", name: "Computers", blurb: "MacBook · HP · Lenovo", image: "/products/macbook-air-m2.jpeg" },
  { slug: "tablets", name: "Tablets", blurb: "iPad · Galaxy Tab", image: "/products/galaxy-tab-a11.jpeg" },
  { slug: "audio", name: "Audio", blurb: "JBL · Bose · Marshall", image: "/products/jbl-boombox-3.jpeg" },
  { slug: "gaming", name: "Gaming", blurb: "PlayStation · accessories", image: "/landing/ps5pro.png" },
  { slug: "fitness", name: "Fitness", blurb: "Apple Watch · bands", image: "/landing/explore-5.png" },
  { slug: "accessories", name: "Accessories", blurb: "Cables · charging · cases", image: "/products/usbc-lightning-cable.jpeg" },
  { slug: "enterprise", name: "Enterprise", blurb: "Fleet laptops · business IT", image: "/products/hp-elitebook-840.png" },
];

export const SEED_BRANDS: Brand[] = [
  { slug: "apple", name: "Apple" },
  { slug: "samsung", name: "Samsung" },
  { slug: "google", name: "Google" },
  { slug: "hp", name: "HP" },
  { slug: "lenovo", name: "Lenovo" },
  { slug: "sony", name: "Sony" },
  { slug: "jbl", name: "JBL" },
  { slug: "bose", name: "Bose" },
  { slug: "marshall", name: "Marshall" },
];

export const SEED_PRODUCTS: Product[] = [
  // ---------------- Phones ----------------
  {
    slug: "iphone-17",
    brand: "apple",
    category: "phones",
    name: "iPhone 17",
    tagline: "The new everyday iPhone.",
    description:
      "The latest iPhone — faster chip, brighter display and the camera system that makes every shot look considered. Genuine unit with full Zambian warranty.",
    badge: "New",
    image: "/products/iphone-17.jpeg",
    specs: [
      ["Display", '6.3" Super Retina XDR'],
      ["Storage", "256GB"],
      ["Camera", "48MP dual system"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "IP17-256", label: "256GB", attributes: { storage: "256GB" }, rrp: 20499, trade: trade(20499), stock: 18 }],
  },
  {
    slug: "samsung-s26-ultra",
    brand: "samsung",
    category: "phones",
    name: "Samsung Galaxy S26 Ultra",
    tagline: "Galaxy AI. S Pen. The flagship.",
    description:
      "Samsung's newest Ultra — the biggest display, the sharpest camera and the S Pen built in. The Android flagship Zambian business buys.",
    badge: "New",
    image: "/products/galaxy-s26-ultra.png",
    specs: [
      ["Display", '6.9" QHD+ Dynamic AMOLED 2X'],
      ["Storage", "256GB / 512GB"],
      ["Camera", "200MP quad system"],
      ["Extras", "S Pen included, Galaxy AI"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [
      { sku: "S26U-256", label: "256GB", attributes: { storage: "256GB" }, rrp: 20499, trade: trade(20499), stock: 12 },
      { sku: "S26U-512", label: "512GB", attributes: { storage: "512GB" }, rrp: 23499, trade: trade(23499), stock: 6 },
    ],
  },
  {
    slug: "iphone-16-plus",
    brand: "apple",
    category: "phones",
    name: "iPhone 16 Plus",
    tagline: "The big-screen iPhone.",
    description:
      "All the power of the 16 on a larger canvas, with the battery to match. A favourite for teams who live on their phone all day.",
    image: "/products/iphone-16-plus.jpeg",
    specs: [
      ["Display", '6.7" Super Retina XDR'],
      ["Storage", "128GB"],
      ["Battery", "Longest-lasting iPhone battery"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "IP16P-128", label: "128GB", attributes: { storage: "128GB" }, rrp: 19999, trade: trade(19999), stock: 9 }],
  },
  {
    slug: "samsung-s25-ultra",
    brand: "samsung",
    category: "phones",
    name: "Samsung Galaxy S25 Ultra",
    tagline: "200MP. S Pen. Titanium.",
    description:
      "The proven Ultra — 200MP camera, titanium frame and the S Pen. Still the volume choice for executive fleets across Zambia.",
    badge: "Best seller",
    image: "/products/galaxy-s25-ultra.jpeg",
    specs: [
      ["Display", '6.9" QHD+ Dynamic AMOLED 2X, 120Hz'],
      ["Storage", "256GB"],
      ["Camera", "200MP quad system"],
      ["Extras", "S Pen included"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "S25U-256", label: "256GB", attributes: { storage: "256GB" }, rrp: 19999, trade: trade(19999), stock: 15 }],
  },
  {
    slug: "iphone-16",
    brand: "apple",
    category: "phones",
    name: "iPhone 16",
    tagline: "The one most people buy.",
    description:
      "The balance of price and capability that makes the 16 the fleet workhorse — fast, durable, and supported for years.",
    badge: "Best seller",
    image: "/products/iphone-16.webp",
    specs: [
      ["Display", '6.1" Super Retina XDR'],
      ["Storage", "128GB"],
      ["Camera", "48MP dual system"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "IP16-128", label: "128GB", attributes: { storage: "128GB" }, rrp: 16475, trade: trade(16475), stock: 22 }],
  },
  {
    slug: "iphone-15",
    brand: "apple",
    category: "phones",
    name: "iPhone 15",
    tagline: "USB-C. Dynamic Island. Value.",
    description:
      "Still one of the best-value iPhones on the shelf — USB-C, Dynamic Island and a camera that punches above the price.",
    image: "/products/iphone-15.jpeg",
    specs: [
      ["Display", '6.1" Super Retina XDR'],
      ["Storage", "128GB"],
      ["Port", "USB-C"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "IP15-128", label: "128GB", attributes: { storage: "128GB" }, rrp: 15999, trade: trade(15999), stock: 14 }],
  },
  {
    slug: "iphone-14",
    brand: "apple",
    category: "phones",
    name: "iPhone 14",
    tagline: "Proven. Priced to deploy.",
    description:
      "A dependable iPhone at a fleet-friendly price — the sweet spot for equipping a whole team on iOS.",
    badge: "Bulk favourite",
    image: "/products/iphone-14.webp",
    specs: [
      ["Display", '6.1" Super Retina XDR'],
      ["Storage", "128GB"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "IP14-128", label: "128GB", attributes: { storage: "128GB" }, rrp: 13999, trade: trade(13999, 0.11), stock: 26 }],
  },
  {
    slug: "iphone-13",
    brand: "apple",
    category: "phones",
    name: "iPhone 13",
    tagline: "The entry iPhone that still flies.",
    description:
      "Years on, the iPhone 13 is still quick, still supported, and still the easiest way to put iOS in a lot of hands at once.",
    badge: "Bulk favourite",
    image: "/products/iphone-13.jpeg",
    specs: [
      ["Display", '6.1" Super Retina XDR'],
      ["Storage", "128GB"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "IP13-128", label: "128GB", attributes: { storage: "128GB" }, rrp: 12999, trade: trade(12999, 0.11), stock: 30 }],
  },
  {
    slug: "galaxy-s25-fe",
    brand: "samsung",
    category: "phones",
    name: "Samsung Galaxy S25 FE",
    tagline: "Flagship features, fan-edition price.",
    description:
      "The Fan Edition brings the Galaxy flagship experience down to a price that scales across a whole workforce.",
    image: "/products/galaxy-s25-fe.avif",
    specs: [
      ["Display", '6.4" Dynamic AMOLED 2X, 120Hz'],
      ["Storage", "128GB"],
      ["Extras", "Galaxy AI"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "S25FE-128", label: "128GB", attributes: { storage: "128GB" }, rrp: 12999, trade: trade(12999), stock: 20 }],
  },
  {
    slug: "pixel-7-pro",
    brand: "google",
    category: "phones",
    name: "Google Pixel 7 Pro",
    tagline: "The camera that thinks.",
    description:
      "Google's Pro Pixel — computational photography that still beats phones twice its price, with clean Android and long support.",
    image: "/products/pixel-7-pro.jpeg",
    specs: [
      ["Display", '6.7" LTPO OLED, 120Hz'],
      ["Storage", "128GB"],
      ["Chip", "Google Tensor G2"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "PX7P-128", label: "128GB", attributes: { storage: "128GB", colour: "Obsidian" }, rrp: 8499, trade: trade(8499), stock: 8 }],
  },
  {
    slug: "galaxy-a17",
    brand: "samsung",
    category: "phones",
    name: "Samsung Galaxy A17",
    tagline: "The staff phone that just works.",
    description:
      "Big battery, clean screen, dependable Samsung software support — the sensible standard-issue handset for large teams.",
    badge: "Bulk favourite",
    image: "/products/galaxy-a17.jpeg",
    specs: [
      ["Display", '6.7" Super AMOLED'],
      ["Storage", "128GB"],
      ["Battery", "5000mAh"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "A17-128", label: "128GB", attributes: { storage: "128GB" }, rrp: 3499, trade: trade(3499, 0.12), stock: 90 }],
  },
  {
    slug: "samsung-a07",
    brand: "samsung",
    category: "phones",
    name: "Samsung Galaxy A07",
    tagline: "Entry smartphone. Deploy by the hundred.",
    description:
      "The most affordable Samsung on the shelf — for field teams, agents and any rollout where the count matters more than the spec.",
    badge: "Bulk favourite",
    image: "/products/samsung-a07.jpeg",
    specs: [
      ["Display", '6.7" HD+'],
      ["Storage", "64GB"],
      ["Battery", "5000mAh"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "A07-64", label: "64GB", attributes: { storage: "64GB" }, rrp: 2299, trade: trade(2299, 0.13), stock: 150 }],
  },

  // ---------------- Computers ----------------
  {
    slug: "hp-probook-450-g10",
    brand: "hp",
    category: "computers",
    name: "HP ProBook 450 G10",
    tagline: "The corporate fleet laptop.",
    description:
      "The business laptop IT departments standardise on — 15.6\" screen, current Intel Core, enterprise security and easy fleet management.",
    badge: "Bulk favourite",
    image: "/products/hp-probook-450.jpeg",
    specs: [
      ["CPU", "Intel Core i5, 13th gen"],
      ["Memory", "8GB DDR4"],
      ["Storage", "512GB NVMe SSD"],
      ["Display", '15.6" FHD'],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "PB450G10", label: "i5 / 512GB", attributes: { memory: "8GB", storage: "512GB" }, rrp: 22650, trade: trade(22650), stock: 24 }],
  },
  {
    slug: "hp-probook-440-g10",
    brand: "hp",
    category: "computers",
    name: "HP ProBook 440 G10",
    tagline: "The 14-inch business standard.",
    description:
      "Same ProBook reliability in a more portable 14\" body — the travel laptop for sales teams and site managers.",
    badge: "Bulk favourite",
    image: "/products/hp-probook-440.jpeg",
    specs: [
      ["CPU", "Intel Core i5, 13th gen"],
      ["Memory", "8GB DDR4"],
      ["Storage", "512GB NVMe SSD"],
      ["Display", '14" FHD'],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "PB440G10", label: "i5 / 512GB", attributes: { memory: "8GB", storage: "512GB" }, rrp: 22650, trade: trade(22650), stock: 20 }],
  },
  {
    slug: "hp-elitebook-840-g10",
    brand: "hp",
    category: "enterprise",
    name: "HP EliteBook 840 G10",
    tagline: "Executive-grade. Enterprise-managed.",
    description:
      "HP's premium business laptop — aluminium build, top-tier security silicon and the manageability enterprise IT requires.",
    image: "/products/hp-elitebook-840.png",
    specs: [
      ["CPU", "Intel Core i7, 13th gen"],
      ["Memory", "16GB DDR5"],
      ["Storage", "512GB NVMe SSD"],
      ["Display", '14" WUXGA'],
      ["Security", "HP Wolf Security, TPM 2.0"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "EB840G10", label: "i7 / 16GB", attributes: { memory: "16GB", storage: "512GB" }, rrp: 21999, trade: trade(21999), stock: 11 }],
  },
  {
    slug: "macbook-air-m2",
    brand: "apple",
    category: "computers",
    name: "MacBook Air M2",
    tagline: "Silent. Thin. All day.",
    description:
      "The laptop for almost everyone — fanless M2 performance, a gorgeous display and battery that survives a full working day plus load-shedding.",
    badge: "Best seller",
    image: "/products/macbook-air-m2.jpeg",
    specs: [
      ["Chip", "Apple M2"],
      ["Memory", "8GB unified"],
      ["Storage", "256GB SSD"],
      ["Display", '13.6" Liquid Retina'],
      ["Battery", "Up to 18 hours"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "MBA-M2-256", label: "256GB", attributes: { storage: "256GB", colour: "Midnight" }, rrp: 21999, trade: trade(21999), stock: 13 }],
  },
  {
    slug: "hp-pavilion-15",
    brand: "hp",
    category: "computers",
    name: "HP Pavilion 15-eg3148nia",
    tagline: "Everyday computing, done properly.",
    description:
      "A well-specified 15\" all-rounder for office work, study and the front desk — comfortable keyboard, full-size screen, sensible price.",
    image: "/products/hp-pavilion-15.jpeg",
    specs: [
      ["CPU", "Intel Core i5"],
      ["Memory", "8GB"],
      ["Storage", "512GB SSD"],
      ["Display", '15.6" FHD'],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "PAV15-EG3", label: "i5 / 512GB", attributes: { memory: "8GB", storage: "512GB" }, rrp: 19999, trade: trade(19999), stock: 16 }],
  },
  {
    slug: "macbook-neo",
    brand: "apple",
    category: "computers",
    name: "MacBook Neo",
    tagline: "The new Mac laptop.",
    description:
      "Apple's newest MacBook — the next step in performance-per-watt, with the build quality and resale value Macs are bought for.",
    badge: "New",
    image: "/products/macbook-neo.webp",
    specs: [
      ["Chip", "Apple silicon"],
      ["Memory", "16GB unified"],
      ["Storage", "256GB SSD"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "MB-NEO-256", label: "256GB", attributes: { storage: "256GB" }, rrp: 18999, trade: trade(18999), stock: 7 }],
  },
  {
    slug: "hp-pavilion-x360",
    brand: "hp",
    category: "computers",
    name: "HP Pavilion x360 14",
    tagline: "Laptop and tablet, one hinge.",
    description:
      "A 360° convertible for presenting, signing and sketching — a favourite with consultants and field staff.",
    image: "/products/hp-pavilion-x360.webp",
    specs: [
      ["CPU", "Intel Core i3"],
      ["Memory", "8GB"],
      ["Storage", "256GB SSD"],
      ["Display", '14" FHD touch, 360° hinge'],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "PAVX360-14", label: "i3 / 256GB", attributes: { memory: "8GB", storage: "256GB" }, rrp: 14999, trade: trade(14999), stock: 10 }],
  },
  {
    slug: "lenovo-thinkbook",
    brand: "lenovo",
    category: "computers",
    name: "Lenovo ThinkBook 15",
    tagline: "The keyboard people swear by.",
    description:
      "ThinkPad DNA at the ThinkBook price — the best keyboard in the business and the durability to match Zambian roads.",
    image: "/products/lenovo-thinkbook.jpeg",
    specs: [
      ["CPU", "Intel Core i5-1135G7"],
      ["Memory", "8GB"],
      ["Storage", "512GB SSD"],
      ["Display", '15.6" FHD'],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "TB15-G2", label: "i5 / 512GB", attributes: { memory: "8GB", storage: "512GB" }, rrp: 14499, trade: trade(14499), stock: 18 }],
  },
  {
    slug: "hp-250-g9",
    brand: "hp",
    category: "computers",
    name: "HP 250 G9",
    tagline: "The volume workhorse.",
    description:
      "Straightforward, reliable and priced for rollouts — the machine to put on fifty desks without a second thought.",
    badge: "Bulk favourite",
    image: "/products/hp-250-g9.jpeg",
    specs: [
      ["CPU", "Intel Core i3"],
      ["Memory", "8GB"],
      ["Storage", "256GB SSD"],
      ["Display", '15.6" FHD'],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "HP250G9", label: "i3 / 256GB", attributes: { memory: "8GB", storage: "256GB" }, rrp: 12999, trade: trade(12999, 0.11), stock: 40 }],
  },
  {
    slug: "lenovo-ideapad-v15",
    brand: "lenovo",
    category: "computers",
    name: "Lenovo IdeaPad V15",
    tagline: "Business basics, well built.",
    description:
      "Lenovo's value business laptop — everything a back-office desk needs, nothing it doesn't.",
    image: "/products/lenovo-ideapad-v15.jpeg",
    specs: [
      ["CPU", "Intel Core i3"],
      ["Memory", "8GB"],
      ["Storage", "256GB SSD"],
      ["Display", '15.6" FHD'],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "IPV15", label: "i3 / 256GB", attributes: { memory: "8GB", storage: "256GB" }, rrp: 12999, trade: trade(12999, 0.11), stock: 34 }],
  },
  {
    slug: "hp-15s",
    brand: "hp",
    category: "computers",
    name: "HP 15s-fq5004nia",
    tagline: "The entry laptop that lasts.",
    description:
      "A dependable entry-level 15\" for study, admin and starter desks — SSD-quick where it counts.",
    image: "/products/hp-15s.jpeg",
    specs: [
      ["CPU", "Intel Core i3"],
      ["Memory", "4GB"],
      ["Storage", "256GB SSD"],
      ["Display", '15.6" FHD'],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "HP15S-FQ5", label: "i3 / 256GB", attributes: { memory: "4GB", storage: "256GB" }, rrp: 7999, trade: trade(7999, 0.12), stock: 45 }],
  },
  {
    slug: "lenovo-ideapad-1",
    brand: "lenovo",
    category: "computers",
    name: "Lenovo IdeaPad 1",
    tagline: "The most affordable way in.",
    description:
      "The lowest-cost laptop on the shelf — for schools, starter desks and any rollout where budget rules.",
    badge: "Bulk favourite",
    image: "/products/lenovo-ideapad-1.jpeg",
    specs: [
      ["CPU", "Intel Celeron"],
      ["Memory", "4GB"],
      ["Storage", "128GB SSD"],
      ["Display", '15.6" HD'],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "IDEAPAD1", label: "4GB / 128GB", attributes: { memory: "4GB", storage: "128GB" }, rrp: 7999, trade: trade(7999, 0.12), stock: 60 }],
  },

  // ---------------- Tablets ----------------
  {
    slug: "galaxy-tab-a11",
    brand: "samsung",
    category: "tablets",
    name: "Samsung Galaxy Tab A11",
    tagline: "The tablet for the floor and the field.",
    description:
      "An affordable, durable Android tablet — point of sale, digital signage, field forms and training rooms.",
    badge: "Bulk favourite",
    image: "/products/galaxy-tab-a11.jpeg",
    specs: [
      ["Display", '11" WUXGA'],
      ["Storage", "64GB, microSD expandable"],
      ["Battery", "All-day"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "TABA11-64", label: "64GB", attributes: { storage: "64GB" }, rrp: 4999, trade: trade(4999, 0.11), stock: 55 }],
  },
  {
    slug: "ipad-pro-11",
    brand: "apple",
    category: "tablets",
    name: 'iPad Pro 11"',
    tagline: "Impossibly thin. Outrageously fast.",
    description:
      "The most advanced iPad — for the boardroom, the design desk and anyone who wants a laptop replacement that weighs nothing.",
    image: "/landing/explore-6.png",
    specs: [
      ["Display", '11" Ultra Retina XDR'],
      ["Storage", "256GB"],
      ["Connectivity", "Wi-Fi 6E"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "IPADPRO11-256", label: "256GB", attributes: { storage: "256GB" }, rrp: 24999, trade: trade(24999), stock: 6 }],
  },

  // ---------------- Audio ----------------
  {
    slug: "jbl-boombox-3",
    brand: "jbl",
    category: "audio",
    name: "JBL Boombox 3",
    tagline: "The one everybody hears.",
    description:
      "Monstrous JBL sound, 24-hour battery and IP67 weatherproofing — the speaker that runs the event, the shop floor and the weekend.",
    badge: "Best seller",
    image: "/products/jbl-boombox-3.jpeg",
    specs: [
      ["Output", "180W"],
      ["Battery", "24 hours"],
      ["Rating", "IP67 dust & waterproof"],
      ["Connectivity", "Wi-Fi & Bluetooth"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "JBL-BB3", label: "Boombox 3", attributes: {}, rrp: 9999, trade: trade(9999), stock: 14 }],
  },
  {
    slug: "jbl-partybox-310",
    brand: "jbl",
    category: "audio",
    name: "JBL PartyBox 310",
    tagline: "240 watts and a light show.",
    description:
      "The event speaker of Zambia — JBL Original Pro sound, dynamic lights, splash-proof, and wheels to take it anywhere.",
    image: "/landing/jbl310.png",
    specs: [
      ["Output", "240W RMS"],
      ["Battery", "18 hours"],
      ["Extras", "Mic + guitar inputs, IPX4"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "JBL-PB310", label: "PartyBox 310", attributes: {}, rrp: 8499, trade: trade(8499), stock: 20 }],
  },
  {
    slug: "bose-nc-700",
    brand: "bose",
    category: "audio",
    name: "Bose Noise Cancelling 700",
    tagline: "World-class quiet.",
    description:
      "Bose's benchmark noise-cancelling headphones — eleven levels of silence and the clearest call microphone in the category.",
    image: "/landing/explore-3.png",
    specs: [
      ["ANC", "11 levels, adjustable"],
      ["Battery", "20 hours"],
      ["Calls", "Four-microphone array"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "BOSE-NC700", label: "NC 700", attributes: { colour: "Black" }, rrp: 8999, trade: trade(8999), stock: 9 }],
  },
  {
    slug: "marshall-woburn-ii",
    brand: "marshall",
    category: "audio",
    name: "Marshall Woburn II",
    tagline: "Rock-and-roll furniture.",
    description:
      "The biggest Marshall home speaker — enormous, room-filling sound in a cabinet that looks as good as it sounds.",
    image: "/landing/explore-2.png",
    specs: [
      ["Output", "130W"],
      ["Connectivity", "Bluetooth 5.0, RCA, 3.5mm"],
      ["Controls", "Analogue bass & treble"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "MRSHL-WOB2", label: "Woburn II", attributes: { colour: "Black" }, rrp: 12999, trade: trade(12999), stock: 5 }],
  },
  {
    slug: "jbl-onyx-studio-6",
    brand: "jbl",
    category: "audio",
    name: "Harman Kardon Onyx Studio 6",
    tagline: "The speaker that looks like an object.",
    description:
      "Harman Kardon's signature design and sound — a portable speaker good enough to leave out on display.",
    image: "/landing/explore-1.png",
    specs: [
      ["Output", "50W"],
      ["Battery", "8 hours"],
      ["Rating", "IPX7 waterproof"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "HK-ONYX6", label: "Onyx Studio 6", attributes: {}, rrp: 5999, trade: trade(5999), stock: 12 }],
  },

  // ---------------- Gaming ----------------
  {
    slug: "ps5-pro",
    brand: "sony",
    category: "gaming",
    name: "PlayStation 5 Pro",
    tagline: "The most powerful PlayStation.",
    description:
      "Sony's flagship console — advanced ray tracing, AI upscaling and 2TB of storage. Genuine stock with Zambian warranty.",
    badge: "New",
    image: "/landing/ps5pro.png",
    specs: [
      ["GPU", "45% faster rendering, advanced ray tracing"],
      ["Storage", "2TB SSD"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "PS5PRO-2TB", label: "2TB", attributes: { storage: "2TB" }, rrp: 22999, trade: trade(22999), stock: 8 }],
  },
  {
    slug: "ps5-dualsense-controller",
    brand: "sony",
    category: "gaming",
    name: "PS5 DualSense Controller",
    tagline: "Haptics you can feel.",
    description:
      "The official DualSense wireless controller — adaptive triggers and haptic feedback. The spare every household needs.",
    badge: "Best seller",
    image: "/products/ps5-controller.jpeg",
    specs: [
      ["Compatibility", "PlayStation 5"],
      ["Features", "Haptic feedback, adaptive triggers"],
      ["Connectivity", "Bluetooth, USB-C"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "PS5-DS-WHT", label: "White", attributes: { colour: "White" }, rrp: 1899, trade: trade(1899, 0.12), stock: 70 }],
  },

  // ---------------- Wearables ----------------
  {
    slug: "apple-watch-ultra-2",
    brand: "apple",
    category: "fitness",
    name: "Apple Watch Ultra 2",
    tagline: "Titanium. Brightest display. Toughest Watch.",
    description:
      "Built for the outdoors and the long day — 3000-nit display, 36-hour battery and titanium that shrugs off the site.",
    image: "/landing/explore-5.png",
    specs: [
      ["Case", "49mm titanium"],
      ["Display", "3000 nits, always-on"],
      ["Battery", "Up to 36 hours"],
      ["Rating", "100m water resistant"],
      ["Warranty", "12 months, E-MARK Zambia"],
    ],
    variants: [{ sku: "AWU2-49", label: "49mm", attributes: { size: "49mm" }, rrp: 17999, trade: trade(17999), stock: 7 }],
  },

  // ---------------- Accessories ----------------
  {
    slug: "usbc-lightning-cable",
    brand: "apple",
    category: "accessories",
    name: "USB-C to Lightning Cable",
    tagline: "The cable everyone loses.",
    description:
      "Fast-charge cable for iPhone and iPad — the accessory that walks out of the office, bought by the box.",
    badge: "Bulk favourite",
    image: "/products/usbc-lightning-cable.jpeg",
    specs: [
      ["Length", "1 metre"],
      ["Supports", "Fast charge & data"],
      ["Warranty", "6 months"],
    ],
    variants: [{ sku: "CBL-USBC-LTG", label: "1m", attributes: {}, rrp: 349, trade: trade(349, 0.15), stock: 400 }],
  },
];


/* ---------- pure helpers (no database) ---------- */

/**
 * What the browser needs to render a cart line — name, picture, prices. The
 * full Product carries specs and descriptions no cart ever shows, so the
 * server sends this slimmer shape to the client instead.
 */
/**
 * The catalog snapshot handed to the browser. `category` and `tagline` are
 * carried so client surfaces that render a product without a server round trip
 * — the cart drawer, the saved list — can colour it by category and describe
 * it, rather than showing a bare name.
 */
export type CartProduct = Pick<Product, "slug" | "name" | "image" | "variants" | "category" | "tagline">;

export function toCartProduct(p: Product): CartProduct {
  return {
    slug: p.slug,
    name: p.name,
    image: p.image,
    variants: p.variants,
    category: p.category,
    tagline: p.tagline,
  };
}

/** The variant a SKU refers to, falling back to the product's first. */
export function getVariant<T extends { variants: Variant[] }>(
  product: T,
  sku?: string | null
): Variant {
  return product.variants.find((v) => v.sku === sku) ?? product.variants[0];
}

export function productStock(p: Pick<Product, "variants">): number {
  return p.variants.reduce((s, v) => s + v.stock, 0);
}

/**
 * Which attribute the variant picker is choosing between — the one that
 * actually differs across the product's variants.
 *
 * Deliberately not "the first key of attributes": jsonb does not preserve key
 * order, so once the catalog comes from Postgres the first key is arbitrary.
 */
export function variantAxis(p: Pick<Product, "variants">): string | undefined {
  return variantAxes(p)[0]?.key ?? [...new Set(p.variants.flatMap((v) => Object.keys(v.attributes)))][0];
}

/**
 * Every attribute the variant picker should offer a row for, with its options
 * in the order the catalog lists them.
 *
 * `variantAxis` above answers "what is the one axis?" and was right while every
 * product varied on storage alone. It cannot describe an iPhone that comes in
 * four storage sizes *and* five colours: collapsing that to one axis gives the
 * shopper twenty buttons labelled "256GB / Midnight" and no way to think about
 * the two choices separately.
 *
 * So this returns the axes — any attribute whose value differs across variants
 * — and <BuyBox> renders one labelled row each. An attribute every variant
 * shares (the memory on a laptop where only storage moves) is not a choice and
 * is left out; a product with a single variant has no axes at all.
 *
 * Ordering is deliberate rather than alphabetical: storage before colour,
 * because capacity changes the price and colour usually doesn't, and a shopper
 * settles the expensive question first. Anything not in PREFERRED keeps catalog
 * order after them.
 *
 * NOTE — this is the *display* side. Whether a product actually has colours
 * depends on the commerce core having variants that say so; as of 2026-08-05
 * almost every product carries one storage variant and no colour, so most PDPs
 * still render a single row or none. Populating that is a data job, not a code
 * one: real SKUs, real prices per tier, real stock.
 */
const PREFERRED_AXIS_ORDER = ["storage", "memory", "colour", "color", "size"];

export function variantAxes(
  p: Pick<Product, "variants">
): { key: string; values: string[] }[] {
  const keys = [...new Set(p.variants.flatMap((v) => Object.keys(v.attributes)))];
  const axes = keys
    .map((key) => ({
      key,
      values: [...new Set(p.variants.map((v) => v.attributes[key]).filter(Boolean))],
    }))
    // one shared value is a fact about the product, not a choice to offer
    .filter((a) => a.values.length > 1);

  const rank = (k: string) => {
    const i = PREFERRED_AXIS_ORDER.indexOf(k.toLowerCase());
    return i === -1 ? PREFERRED_AXIS_ORDER.length + keys.indexOf(k) : i;
  };
  return axes.sort((a, b) => rank(a.key) - rank(b.key));
}

/**
 * The variant matching a chosen value on every axis.
 *
 * Returns undefined when the combination does not exist — a colour that is only
 * made in the larger capacity, say. That is a real state and the caller has to
 * show it rather than silently substituting a different variant, which would
 * quietly change the price under the shopper's chosen options.
 */
export function matchVariant(
  p: Pick<Product, "variants">,
  chosen: Record<string, string>
): Variant | undefined {
  return p.variants.find((v) => Object.entries(chosen).every(([k, val]) => v.attributes[k] === val));
}
