// data/products.js
// -----------------------------------------------------------------------------
// The real Prakritik catalogue, copied from the existing store (lovesmaking.com)
// on 11 Dec 2026: names, prices (₹, GST inclusive), MRP, stock, badges, ratings,
// descriptions, highlights and personalisation options are exactly as listed there.
//
// Left out on purpose: two test items ("E2E Dynamic Gift…", "Finance Team") and
// the empty "Himanshu Gupta" category. "birthday gift" was a duplicate of
// "Birthday Gifts", so its one product is filed under Birthday Gifts.
//
// PHOTOS: /images/products/<slug>.jpg. Most are the same Unsplash stand-ins the
// old store used; 13 of its own photos were broken there (404), so those got a
// close free Unsplash match. Replace any file with the real product photo,
// keeping the file name.
//
// Later (MERN): this becomes GET /api/products (same field names).
// -----------------------------------------------------------------------------

export const CATEGORIES = [
  {
    slug: "anniversary",
    name: "Anniversary Gifts",
    count: 3
  },
  {
    slug: "birthday",
    name: "Birthday Gifts",
    count: 1
  },
  {
    slug: "chocolates",
    name: "Chocolates & Sweet Boxes",
    count: 2
  },
  {
    slug: "couple",
    name: "Couple & Love Gifts",
    count: 9
  },
  {
    slug: "personalized",
    name: "Personalized Gifts",
    count: 6
  },
  {
    slug: "love",
    name: "Relationship Care",
    count: 5
  },
  {
    slug: "candles",
    name: "Scented Candles & Aroma",
    count: 4
  },
  {
    slug: "valentine",
    name: "Valentine’s Specials",
    count: 2
  },
  {
    slug: "wedding",
    name: "Wedding Gifts",
    count: 4
  }
];

export const PRODUCTS = [
  {
    id: 55,
    slug: "romantic-aroma-burner-heart-candle-chocolate-set",
    sku: "LM-0036",
    name: "Aroma Vaporizer, Heart Candles & Chocolate Set",
    category: "candles",
    categoryName: "Scented Candles & Aroma",
    occasion: "valentine",
    price: 1399,
    originalPrice: 1899,
    stock: 25,
    badge: "Hot",
    rating: 5,
    reviewCount: 147,
    shortDescription: "Inspired by IRIS aromachology gift sets—complete open-box set includes a handcrafted cream ceramic oil burner, Rose & Relax essential oil dropper bottles, 4 heart-shaped scented tea-light candles, and a gold-foiled artisan dark chocolate ba…",
    description: "Inspired by IRIS aromachology gift sets—complete open-box set includes a handcrafted cream ceramic oil burner, Rose & Relax essential oil dropper bottles, 4 heart-shaped scented tea-light candles, and a gold-foiled artisan dark chocolate bar.",
    features: [
      "Ceramic Burner + 2 Essential Oils",
      "4 Heart Tea-Lights + Artisan Chocolate Bar",
      "Die-Cut Dusty Rose & Burgundy Box"
    ],
    img: "/images/products/romantic-aroma-burner-heart-candle-chocolate-set.jpg",
    personalization: [
      "names",
      "message"
    ],
    tags: [
      "vaporizer",
      "aroma",
      "candle",
      "chocolate",
      "valentine"
    ],
    createdAt: "2026-11-28T04:32:00+00:00"
  },
  {
    id: 54,
    slug: "eternal-red-rose-ferrero-chocolate-drawer-box",
    sku: "LM-0035",
    name: "Royal Velvet Heart Chocolate & Rose Gift Box",
    category: "chocolates",
    categoryName: "Chocolates & Sweet Boxes",
    occasion: "valentine",
    price: 2199,
    originalPrice: 2999,
    stock: 20,
    badge: "Bestseller",
    rating: 5,
    reviewCount: 229,
    shortDescription: "Presented in our signature burgundy satin-ribbon box with gold LM crest, revealing 16 artisan heart-shaped dark, milk and berry Belgian chocolates alongside our gold-foiled sleeve and handwritten-style note card.",
    description: "Presented in our signature burgundy satin-ribbon box with gold LM crest, revealing 16 artisan heart-shaped dark, milk and berry Belgian chocolates alongside our gold-foiled sleeve and handwritten-style note card.",
    features: [
      "16 Heart Belgian Pralines in Gold Cups",
      "Burgundy Satin Bow Lid with LM Tag",
      "Velvet Keepsake Box & Gift Card"
    ],
    img: "/images/products/eternal-red-rose-ferrero-chocolate-drawer-box.jpg",
    personalization: [
      "names",
      "message"
    ],
    tags: [
      "rose",
      "chocolate",
      "ferrero",
      "valentine",
      "drawer"
    ],
    createdAt: "2026-11-28T04:32:00+00:00"
  },
  {
    id: 53,
    slug: "champagne-rose-votive-candle-trio-set",
    sku: "LM-0034",
    name: "Champagne Rose & Oud Candle Trio Box",
    category: "candles",
    categoryName: "Scented Candles & Aroma",
    occasion: "valentine",
    price: 1149,
    originalPrice: 1599,
    stock: 35,
    badge: "Bestseller",
    rating: 5,
    reviewCount: 182,
    shortDescription: "A luxury trio of aromatic glass votive candles—Rose, Vanilla, and Midnight Oud—nestled inside a custom dusty-rose die-cut insert with 3 brushed gold lids and a gold-trimmed Love’s Making satin-bow gift box.",
    description: "A luxury trio of aromatic glass votive candles—Rose, Vanilla, and Midnight Oud—nestled inside a custom dusty-rose die-cut insert with 3 brushed gold lids and a gold-trimmed Love’s Making satin-bow gift box.",
    features: [
      "3 Glass Votives (Rose, Vanilla, Oud)",
      "3 Brushed Gold Lids + Note Card",
      "Die-Cut Gold & Burgundy Gift Box"
    ],
    img: "/images/products/champagne-rose-votive-candle-trio-set.jpg",
    personalization: [],
    tags: [
      "candle",
      "votive",
      "trio",
      "fragrance",
      "valentine"
    ],
    createdAt: "2026-11-28T04:32:00+00:00"
  },
  {
    id: 52,
    slug: "bundle-of-love-candle-chocolate-lamp-combo",
    sku: "LM-0033",
    name: "Bundle of Love — Candle, Chocolate & Rose Set",
    category: "valentine",
    categoryName: "Valentine’s Specials",
    occasion: "valentine",
    price: 2499,
    originalPrice: 3499,
    stock: 22,
    badge: "Hot",
    rating: 5,
    reviewCount: 294,
    shortDescription: "The ultimate Valentine’s Day grand gesture in a partitioned velvet & cream magnetic hamper box: includes a hand-poured frosted blush soy jar candle, artisan heart chocolate pralines, a preserved crimson rose, and a ribbon-tied love letter c…",
    description: "The ultimate Valentine’s Day grand gesture in a partitioned velvet & cream magnetic hamper box: includes a hand-poured frosted blush soy jar candle, artisan heart chocolate pralines, a preserved crimson rose, and a ribbon-tied love letter card.",
    features: [
      "Soy Jar Candle + 9 Heart Truffles",
      "Preserved Rose & Custom Note Card",
      "Complete Magnetic Keepsake Box"
    ],
    img: "/images/products/bundle-of-love-candle-chocolate-lamp-combo.jpg",
    personalization: [
      "names",
      "date",
      "message",
      "photo"
    ],
    tags: [
      "valentine",
      "bundle",
      "candle",
      "chocolate",
      "lamp",
      "hamper"
    ],
    createdAt: "2026-11-28T04:32:00+00:00"
  },
  {
    id: 50,
    slug: "artisan-heart-praline-truffle-chocolate-box",
    sku: "LM-0031",
    name: "Artisan Heart Praline Chocolate Box",
    category: "chocolates",
    categoryName: "Chocolates & Sweet Boxes",
    occasion: "valentine",
    price: 999,
    originalPrice: 1399,
    stock: 35,
    badge: "Bestseller",
    rating: 5,
    reviewCount: 241,
    shortDescription: "A romantic 16-piece luxury chocolate collection featuring heart-shaped Belgian dark, milk and ruby strawberry pralines in gold-fluted cups, complete with our dusty-rose velvet-lined box, burgundy satin bow lid with gold LM charm, outer gift…",
    description: "A romantic 16-piece luxury chocolate collection featuring heart-shaped Belgian dark, milk and ruby strawberry pralines in gold-fluted cups, complete with our dusty-rose velvet-lined box, burgundy satin bow lid with gold LM charm, outer gift sleeve and love note card.",
    features: [
      "16 Handcrafted Heart Pralines",
      "Velvet Box + Satin LM Ribbon Lid",
      "Gold-Foiled Sleeve & Note Card"
    ],
    img: "/images/products/artisan-heart-praline-truffle-chocolate-box.jpg",
    personalization: [
      "names",
      "message"
    ],
    tags: [
      "chocolate",
      "truffle",
      "valentine",
      "heart",
      "sweet"
    ],
    createdAt: "2026-11-28T04:32:00+00:00"
  },
  {
    id: 49,
    slug: "valentine-velvet-chocolate-candle-hamper",
    sku: "LM-0030",
    name: "Valentine’s Chocolate & Candle Hamper",
    category: "valentine",
    categoryName: "Valentine’s Specials",
    occasion: "valentine",
    price: 1899,
    originalPrice: 2599,
    stock: 30,
    badge: "Bestseller",
    rating: 5,
    reviewCount: 318,
    shortDescription: "Our signature Valentine’s Day open-compartment hamper box pairing a frosted blush soy jar candle with gold lid, 9 handcrafted heart-shaped Belgian chocolate truffles, a preserved crimson rose, and a satin-tied love note card.",
    description: "Our signature Valentine’s Day open-compartment hamper box pairing a frosted blush soy jar candle with gold lid, 9 handcrafted heart-shaped Belgian chocolate truffles, a preserved crimson rose, and a satin-tied love note card.",
    features: [
      "9 Heart Belgian Truffles + Soy Candle",
      "Preserved Red Rose & Ribbon Card",
      "Partitioned Burgundy Magnetic Box"
    ],
    img: "/images/products/valentine-velvet-chocolate-candle-hamper.jpg",
    personalization: [
      "names",
      "date",
      "message"
    ],
    tags: [
      "valentine",
      "chocolate",
      "candle",
      "hamper",
      "rose"
    ],
    createdAt: "2026-11-28T04:32:00+00:00"
  },
  {
    id: 48,
    slug: "rose-peony-luxury-scented-jar-candle",
    sku: "LM-0029",
    name: "Rose & Peony Scented Soy Jar Candle",
    category: "candles",
    categoryName: "Scented Candles & Aroma",
    occasion: "valentine",
    price: 899,
    originalPrice: 1299,
    stock: 40,
    badge: "Bestseller",
    rating: 5,
    reviewCount: 276,
    shortDescription: "Inspired by luxury home fragrance rituals, this hand-poured 100% natural soy wax candle blends Damask rose petals, blush peony and warm vanilla bean inside a ribbed frosted blush glass jar. Complete box includes brushed gold lid, glass matc…",
    description: "Inspired by luxury home fragrance rituals, this hand-poured 100% natural soy wax candle blends Damask rose petals, blush peony and warm vanilla bean inside a ribbed frosted blush glass jar. Complete box includes brushed gold lid, glass match vial, dried rose buds, and custom love note card inside our rigid Love’s Making gift box.",
    features: [
      "45-Hr Clean Soy Burn + Gold Lid",
      "Glass Match Vial & Rose Buds",
      "Rigid Burgundy & Cream Gift Box"
    ],
    img: "/images/products/rose-peony-luxury-scented-jar-candle.jpg",
    personalization: [
      "names",
      "message"
    ],
    tags: [
      "candle",
      "scented",
      "rose",
      "valentine",
      "aroma"
    ],
    createdAt: "2026-11-28T04:32:00+00:00"
  },
  {
    id: 28,
    slug: "long-distance-love-box",
    sku: "LM-0028",
    name: "Long-Distance Love Box",
    category: "love",
    categoryName: "Relationship Care",
    occasion: "long-distance",
    price: 1899,
    originalPrice: 2599,
    stock: 25,
    badge: "Bestseller",
    rating: 5,
    reviewCount: 110,
    shortDescription: "A refined long-distance love box with matching tokens and letters to keep connection close.",
    description: "A refined long-distance love box with matching tokens and letters to keep connection close.",
    features: [
      "Matching tokens",
      "Letter set",
      "Shared ritual guide"
    ],
    img: "/images/products/long-distance-love-box.jpg",
    personalization: [
      "names",
      "photo",
      "message"
    ],
    tags: [
      "ldr",
      "love",
      "box"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 27,
    slug: "romantic-date-night-box",
    sku: "LM-0027",
    name: "Romantic Date Night Box",
    category: "couple",
    categoryName: "Couple & Love Gifts",
    occasion: "valentine",
    price: 1599,
    originalPrice: 2099,
    stock: 25,
    badge: "Bestseller",
    rating: 5,
    reviewCount: 92,
    shortDescription: "An elevated date-night experience box with ambience pieces, prompts and sweet details.",
    description: "An elevated date-night experience box with ambience pieces, prompts and sweet details.",
    features: [
      "Ambience kit",
      "Prompt cards",
      "Treats"
    ],
    img: "/images/products/romantic-date-night-box.jpg",
    personalization: [
      "photo",
      "names",
      "date",
      "message"
    ],
    tags: [
      "date",
      "romantic",
      "box"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 25,
    slug: "anniversary-memory-box",
    sku: "LM-0025",
    name: "Anniversary Memory Box",
    category: "anniversary",
    categoryName: "Anniversary Gifts",
    occasion: "anniversary",
    price: 1699,
    originalPrice: 2299,
    stock: 25,
    badge: "Bestseller",
    rating: 5,
    reviewCount: 156,
    shortDescription: "A keepsake memory box for tickets, letters and photographs from your shared years.",
    description: "A keepsake memory box for tickets, letters and photographs from your shared years.",
    features: [
      "Compartment design",
      "Name plaque option",
      "Soft-lined interior"
    ],
    img: "/images/products/anniversary-memory-box.jpg",
    personalization: [
      "names",
      "date",
      "message",
      "photo"
    ],
    tags: [
      "memory",
      "box",
      "anniversary"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 24,
    slug: "romantic-room-decoration",
    sku: "LM-0024",
    name: "Romantic Room Decoration",
    category: "wedding",
    categoryName: "Wedding Gifts",
    occasion: "anniversary",
    price: 1599,
    originalPrice: 2199,
    stock: 25,
    badge: "Hot",
    rating: 5,
    reviewCount: 134,
    shortDescription: "Fairy lights, petals and candle accents for a romantic room setup — perfect for proposals and anniversaries.",
    description: "Fairy lights, petals and candle accents for a romantic room setup — perfect for proposals and anniversaries.",
    features: [
      "Fairy lights",
      "Petal pack",
      "Setup guide"
    ],
    img: "/images/products/romantic-room-decoration.jpg",
    personalization: [
      "photo",
      "names",
      "date",
      "message"
    ],
    tags: [
      "decoration",
      "bedroom",
      "romantic"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 22,
    slug: "wedding-return-gifts",
    sku: "LM-0022",
    name: "Wedding Return Gifts",
    category: "wedding",
    categoryName: "Wedding Gifts",
    occasion: "wedding",
    price: 2999,
    originalPrice: 3999,
    stock: 25,
    badge: "Bestseller",
    rating: 4,
    reviewCount: 78,
    shortDescription: "Thoughtfully packed wedding return gifts for guests — premium, cohesive and ready for bulk celebration orders.",
    description: "Thoughtfully packed wedding return gifts for guests — premium, cohesive and ready for bulk celebration orders.",
    features: [
      "Pack of 10",
      "Custom tag option",
      "Elegant packing"
    ],
    img: "/images/products/wedding-return-gifts.jpg",
    personalization: [
      "names",
      "date",
      "message"
    ],
    tags: [
      "return-gift",
      "wedding",
      "pack"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 20,
    slug: "bride-groom-hamper",
    sku: "LM-0020",
    name: "Bride-Groom Hamper",
    category: "wedding",
    categoryName: "Wedding Gifts",
    occasion: "wedding",
    price: 4999,
    originalPrice: 6999,
    stock: 10,
    badge: "Premium",
    rating: 5,
    reviewCount: 45,
    shortDescription: "A royal bride-groom hamper with curated wedding-day essentials, keepsakes and celebratory accents.",
    description: "A royal bride-groom hamper with curated wedding-day essentials, keepsakes and celebratory accents.",
    features: [
      "Luxury presentation",
      "Couple keepsakes",
      "Custom name card"
    ],
    img: "/images/products/bride-groom-hamper.jpg",
    personalization: [
      "names",
      "date",
      "message"
    ],
    tags: [
      "wedding",
      "bride",
      "hamper"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 19,
    slug: "spotify-song-frame",
    sku: "LM-0019",
    name: "Spotify Song Frame",
    category: "personalized",
    categoryName: "Personalized Gifts",
    occasion: "anniversary",
    price: 1499,
    originalPrice: 1999,
    stock: 25,
    badge: "Bestseller",
    rating: 5,
    reviewCount: 408,
    shortDescription: "A custom song frame featuring your track, photo and scannable code — a soundtrack to your love story.",
    description: "A custom song frame featuring your track, photo and scannable code — a soundtrack to your love story.",
    features: [
      "Scannable song code",
      "Photo personalization",
      "Display stand"
    ],
    img: "/images/products/spotify-song-frame.jpg",
    personalization: [
      "photo",
      "names",
      "message",
      "songLink"
    ],
    tags: [
      "spotify",
      "music",
      "frame"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 18,
    slug: "custom-cushion",
    sku: "LM-0018",
    name: "Custom Cushion",
    category: "personalized",
    categoryName: "Personalized Gifts",
    occasion: "anniversary",
    price: 699,
    originalPrice: 999,
    stock: 25,
    badge: "Hot",
    rating: 4,
    reviewCount: 342,
    shortDescription: "A soft custom cushion printed with your photo, names or a favourite quote for cosy romantic corners.",
    description: "A soft custom cushion printed with your photo, names or a favourite quote for cosy romantic corners.",
    features: [
      "Soft velvet feel",
      "Fade-resistant print",
      "Hidden zip cover"
    ],
    img: "/images/products/custom-cushion.jpg",
    personalization: [
      "photo",
      "names",
      "message",
      "size"
    ],
    tags: [
      "cushion",
      "pillow",
      "photo"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 14,
    slug: "custom-photo-album",
    sku: "LM-0014",
    name: "Custom Photo Album",
    category: "personalized",
    categoryName: "Personalized Gifts",
    occasion: "anniversary",
    price: 1899,
    originalPrice: 2599,
    stock: 25,
    badge: "Bestseller",
    rating: 5,
    reviewCount: 112,
    shortDescription: "A luxury photo album with embossed names — designed to hold your favourite chapters in one place.",
    description: "A luxury photo album with embossed names — designed to hold your favourite chapters in one place.",
    features: [
      "Premium cover",
      "Name embossing",
      "Acid-free pages"
    ],
    img: "/images/products/custom-photo-album.jpg",
    personalization: [
      "names",
      "date",
      "photo",
      "message"
    ],
    tags: [
      "album",
      "photo",
      "leather"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 13,
    slug: "birthday-surprise-box",
    sku: "LM-0013",
    name: "Birthday Surprise Box",
    category: "birthday",
    categoryName: "Birthday Gifts",
    occasion: "birthday",
    price: 2199,
    originalPrice: 2999,
    stock: 25,
    badge: "Bestseller",
    rating: 5,
    reviewCount: 203,
    shortDescription: "A birthday surprise box packed with personalized touches, décor accents and celebration-ready details.",
    description: "A birthday surprise box packed with personalized touches, décor accents and celebration-ready details.",
    features: [
      "Personalized card",
      "Surprise layers",
      "Celebration décor"
    ],
    img: "/images/products/birthday-surprise-box.jpg",
    personalization: [
      "names",
      "photo",
      "message"
    ],
    tags: [
      "birthday",
      "surprise",
      "box"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 12,
    slug: "valentine-combo",
    sku: "LM-0012",
    name: "Valentine Combo",
    category: "love",
    categoryName: "Relationship Care",
    occasion: "valentine",
    price: 1599,
    originalPrice: 2299,
    stock: 25,
    badge: "Hot",
    rating: 4,
    reviewCount: 143,
    shortDescription: "A romantic Valentine combo of treats, a keepsake and a personal message card — ready for February love.",
    description: "A romantic Valentine combo of treats, a keepsake and a personal message card — ready for February love.",
    features: [
      "Curated combo",
      "Gift wrap included",
      "Message card"
    ],
    img: "/images/products/valentine-combo.jpg",
    personalization: [
      "photo",
      "names",
      "date",
      "message"
    ],
    tags: [
      "valentine",
      "combo",
      "week"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 10,
    slug: "proposal-kit",
    sku: "LM-0010",
    name: "Proposal Kit",
    category: "love",
    categoryName: "Relationship Care",
    occasion: "proposal",
    price: 3499,
    originalPrice: 4999,
    stock: 12,
    badge: "Premium",
    rating: 5,
    reviewCount: 36,
    shortDescription: "A premium proposal kit with décor accents, a ring box presentation and guided setup ideas for an unforgettable yes.",
    description: "A premium proposal kit with décor accents, a ring box presentation and guided setup ideas for an unforgettable yes.",
    features: [
      "Luxury ring box",
      "Décor accents",
      "Setup guide"
    ],
    img: "/images/products/proposal-kit.jpg",
    personalization: [
      "names",
      "date",
      "message"
    ],
    tags: [
      "proposal",
      "ring",
      "luxury"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 9,
    slug: "long-distance-relationship-box",
    sku: "LM-0009",
    name: "Long-Distance Relationship Box",
    category: "love",
    categoryName: "Relationship Care",
    occasion: "long-distance",
    price: 1799,
    originalPrice: 2499,
    stock: 25,
    badge: "Bestseller",
    rating: 5,
    reviewCount: 98,
    shortDescription: "A care package designed for couples apart — matching tokens, letters and little rituals that close the distance.",
    description: "A care package designed for couples apart — matching tokens, letters and little rituals that close the distance.",
    features: [
      "Matching keepsakes",
      "Love letter kit",
      "Open-when notes"
    ],
    img: "/images/products/long-distance-relationship-box.jpg",
    personalization: [
      "names",
      "photo",
      "message"
    ],
    tags: [
      "long-distance",
      "ldr",
      "kit"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 6,
    slug: "anniversary-gift-hamper",
    sku: "LM-0006",
    name: "Anniversary Gift Hamper",
    category: "couple",
    categoryName: "Couple & Love Gifts",
    occasion: "anniversary",
    price: 2499,
    originalPrice: 3499,
    stock: 25,
    badge: "Bestseller",
    rating: 5,
    reviewCount: 87,
    shortDescription: "A curated luxury hamper with chocolates, candles, a mini frame and love notes — designed for anniversary celebrations.",
    description: "A curated luxury hamper with chocolates, candles, a mini frame and love notes — designed for anniversary celebrations.",
    features: [
      "Premium curated items",
      "Custom message card",
      "Luxury packaging"
    ],
    img: "/images/products/anniversary-gift-hamper.jpg",
    personalization: [
      "names",
      "date",
      "message"
    ],
    tags: [
      "hamper",
      "anniversary",
      "premium"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 2,
    slug: "personalized-couple-led-lamp",
    sku: "LM-0002",
    name: "Personalized Couple LED Lamp",
    category: "couple",
    categoryName: "Couple & Love Gifts",
    occasion: "anniversary",
    price: 1499,
    originalPrice: 1999,
    stock: 25,
    badge: "Bestseller",
    rating: 5,
    reviewCount: 189,
    shortDescription: "A warm-glow LED lamp personalized with your photo and message. Soft ambient light turns everyday evenings into intimate moments.",
    description: "A warm-glow LED lamp personalized with your photo and message. Soft ambient light turns everyday evenings into intimate moments.",
    features: [
      "Warm LED glow",
      "Photo + text personalization",
      "USB powered"
    ],
    img: "/images/products/personalized-couple-led-lamp.jpg",
    personalization: [
      "photo",
      "names",
      "date",
      "message",
      "size"
    ],
    tags: [
      "led",
      "lamp",
      "personalized"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 1,
    slug: "couple-photo-frame",
    sku: "LM-0001",
    name: "Couple Photo Frame",
    category: "couple",
    categoryName: "Couple & Love Gifts",
    occasion: "anniversary",
    price: 799,
    originalPrice: 1299,
    stock: 25,
    badge: "Bestseller",
    rating: 5,
    reviewCount: 234,
    shortDescription: "A refined wooden couple photo frame designed to hold your favourite shared memory. Personalize with names and a special date for a keepsake that feels truly yours.",
    description: "A refined wooden couple photo frame designed to hold your favourite shared memory. Personalize with names and a special date for a keepsake that feels truly yours.",
    features: [
      "Solid wood frame",
      "Custom name engraving",
      "Gift-ready box"
    ],
    img: "/images/products/couple-photo-frame.jpg",
    personalization: [
      "photo",
      "names",
      "date",
      "message",
      "frameColour"
    ],
    tags: [
      "photo",
      "frame",
      "love"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 51,
    slug: "lavender-french-rose-reed-diffuser-set",
    sku: "LM-0032",
    name: "Lavender & Rose Reed Diffuser Gift Set",
    category: "candles",
    categoryName: "Scented Candles & Aroma",
    occasion: "anniversary",
    price: 1299,
    originalPrice: 1799,
    stock: 28,
    badge: "New",
    rating: 5,
    reviewCount: 164,
    shortDescription: "A flame-free luxury home fragrance reed diffuser set complete with a frosted blush apothecary bottle, 8 natural rattan reeds, 100ml amber botanical oil bottle, dried lavender & rose buds, and a die-cut dusty-rose & burgundy Love’s Making pr…",
    description: "A flame-free luxury home fragrance reed diffuser set complete with a frosted blush apothecary bottle, 8 natural rattan reeds, 100ml amber botanical oil bottle, dried lavender & rose buds, and a die-cut dusty-rose & burgundy Love’s Making presentation box.",
    features: [
      "Frosted Diffuser + 8 Rattan Reeds",
      "100ml Amber Refill Oil & Botanicals",
      "Rigid Love’s Making Gift Box"
    ],
    img: "/images/products/lavender-french-rose-reed-diffuser-set.jpg",
    personalization: [],
    tags: [
      "diffuser",
      "reed",
      "fragrance",
      "candle",
      "aroma"
    ],
    createdAt: "2026-11-28T04:32:00+00:00"
  },
  {
    id: 26,
    slug: "couple-photo-album",
    sku: "LM-0026",
    name: "Couple Photo Album",
    category: "couple",
    categoryName: "Couple & Love Gifts",
    occasion: "anniversary",
    price: 1799,
    originalPrice: 2499,
    stock: 25,
    badge: "New",
    rating: 5,
    reviewCount: 121,
    shortDescription: "A couple-focused photo album with elegant pages for portraits, travels and everyday love.",
    description: "A couple-focused photo album with elegant pages for portraits, travels and everyday love.",
    features: [
      "Lay-flat pages",
      "Custom cover",
      "Gift sleeve"
    ],
    img: "/images/products/couple-photo-album.jpg",
    personalization: [
      "names",
      "date",
      "photo"
    ],
    tags: [
      "album",
      "couple",
      "photo"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 23,
    slug: "anniversary-decoration-kit",
    sku: "LM-0023",
    name: "Anniversary Decoration Kit",
    category: "anniversary",
    categoryName: "Anniversary Gifts",
    occasion: "anniversary",
    price: 1199,
    originalPrice: 1699,
    stock: 25,
    badge: null,
    rating: 5,
    reviewCount: 57,
    shortDescription: "Banners, balloons and soft décor accents to transform any space into an anniversary celebration.",
    description: "Banners, balloons and soft décor accents to transform any space into an anniversary celebration.",
    features: [
      "Easy setup",
      "Coordinated colour palette",
      "Reusable accents"
    ],
    img: "/images/products/anniversary-decoration-kit.jpg",
    personalization: [
      "names",
      "date"
    ],
    tags: [
      "decoration",
      "kit",
      "anniversary"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 21,
    slug: "couple-welcome-board",
    sku: "LM-0021",
    name: "Couple Welcome Board",
    category: "wedding",
    categoryName: "Wedding Gifts",
    occasion: "wedding",
    price: 1699,
    originalPrice: 2299,
    stock: 25,
    badge: null,
    rating: 5,
    reviewCount: 63,
    shortDescription: "An elegant welcome board with your names and wedding date — a beautiful entrance statement for guests.",
    description: "An elegant welcome board with your names and wedding date — a beautiful entrance statement for guests.",
    features: [
      "Custom calligraphy style",
      "Lightweight board",
      "Floral-ready design"
    ],
    img: "/images/products/couple-welcome-board.jpg",
    personalization: [
      "names",
      "date",
      "message"
    ],
    tags: [
      "board",
      "welcome",
      "wedding"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 17,
    slug: "engraved-bottle",
    sku: "LM-0017",
    name: "Engraved Bottle",
    category: "personalized",
    categoryName: "Personalized Gifts",
    occasion: "birthday",
    price: 749,
    originalPrice: 1099,
    stock: 25,
    badge: null,
    rating: 5,
    reviewCount: 195,
    shortDescription: "A matte stainless steel bottle engraved with names or a date — practical, premium and personal.",
    description: "A matte stainless steel bottle engraved with names or a date — practical, premium and personal.",
    features: [
      "Insulated steel",
      "Custom engraving",
      "Leak-resistant lid"
    ],
    img: "/images/products/engraved-bottle.jpg",
    personalization: [
      "names",
      "date",
      "message"
    ],
    tags: [
      "bottle",
      "engraved",
      "steel"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 16,
    slug: "name-wallet-keychain",
    sku: "LM-0016",
    name: "Name Wallet / Keychain",
    category: "personalized",
    categoryName: "Personalized Gifts",
    occasion: "birthday",
    price: 899,
    originalPrice: 1499,
    stock: 25,
    badge: null,
    rating: 4,
    reviewCount: 287,
    shortDescription: "Choose a leather wallet or metal keychain engraved with a name or short message — everyday luxury with meaning.",
    description: "Choose a leather wallet or metal keychain engraved with a name or short message — everyday luxury with meaning.",
    features: [
      "Premium materials",
      "Precision engraving",
      "Gift pouch"
    ],
    img: "/images/products/name-wallet-keychain.jpg",
    personalization: [
      "names",
      "message"
    ],
    tags: [
      "wallet",
      "keychain",
      "name"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 15,
    slug: "couple-caricature-frame",
    sku: "LM-0015",
    name: "Couple Caricature Frame",
    category: "personalized",
    categoryName: "Personalized Gifts",
    occasion: "birthday",
    price: 1199,
    originalPrice: 1699,
    stock: 25,
    badge: null,
    rating: 5,
    reviewCount: 88,
    shortDescription: "A playful custom caricature of the two of you, framed and ready to gift for birthdays or anniversaries.",
    description: "A playful custom caricature of the two of you, framed and ready to gift for birthdays or anniversaries.",
    features: [
      "Artist-style illustration",
      "Wooden frame",
      "Digital preview"
    ],
    img: "/images/products/couple-caricature-frame.jpg",
    personalization: [
      "photo",
      "names",
      "message",
      "referenceImage"
    ],
    tags: [
      "caricature",
      "art",
      "frame"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 11,
    slug: "first-anniversary-kit",
    sku: "LM-0011",
    name: "First Anniversary Kit",
    category: "anniversary",
    categoryName: "Anniversary Gifts",
    occasion: "anniversary",
    price: 1999,
    originalPrice: 2799,
    stock: 25,
    badge: null,
    rating: 5,
    reviewCount: 71,
    shortDescription: "A paper-anniversary inspired memory kit to preserve your first year — photos, tickets and handwritten notes.",
    description: "A paper-anniversary inspired memory kit to preserve your first year — photos, tickets and handwritten notes.",
    features: [
      "Memory box",
      "Photo sleeves",
      "Timeline cards"
    ],
    img: "/images/products/first-anniversary-kit.jpg",
    personalization: [
      "names",
      "date",
      "photo",
      "message"
    ],
    tags: [
      "anniversary",
      "memory",
      "box"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 8,
    slug: "apology-gift-box",
    sku: "LM-0008",
    name: "Apology Gift Box",
    category: "love",
    categoryName: "Relationship Care",
    occasion: "apology",
    price: 899,
    originalPrice: 1299,
    stock: 25,
    badge: "New",
    rating: 5,
    reviewCount: 52,
    shortDescription: "A thoughtful apology box with a handwritten-style card, treats and a small keepsake to help you reconnect.",
    description: "A thoughtful apology box with a handwritten-style card, treats and a small keepsake to help you reconnect.",
    features: [
      "Apology card included",
      "Curated comfort treats",
      "Ready to gift"
    ],
    img: "/images/products/apology-gift-box.jpg",
    personalization: [
      "names",
      "message"
    ],
    tags: [
      "apology",
      "box",
      "sorry"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 7,
    slug: "date-night-box",
    sku: "LM-0007",
    name: "Date Night Box",
    category: "couple",
    categoryName: "Couple & Love Gifts",
    occasion: "valentine",
    price: 1499,
    originalPrice: 1999,
    stock: 25,
    badge: "New",
    rating: 5,
    reviewCount: 64,
    shortDescription: "Everything you need for an at-home date night — prompts, treats and soft lighting accents for an intimate evening.",
    description: "Everything you need for an at-home date night — prompts, treats and soft lighting accents for an intimate evening.",
    features: [
      "Conversation cards",
      "Scented candle",
      "Treats & décor accents"
    ],
    img: "/images/products/date-night-box.jpg",
    personalization: [
      "photo",
      "names",
      "date",
      "message"
    ],
    tags: [
      "date",
      "box",
      "surprise"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 5,
    slug: "love-letter-box",
    sku: "LM-0005",
    name: "Love Letter Box",
    category: "couple",
    categoryName: "Couple & Love Gifts",
    occasion: "apology",
    price: 449,
    originalPrice: 699,
    stock: 25,
    badge: null,
    rating: 4,
    reviewCount: 128,
    shortDescription: "A vintage-inspired letter box for handwritten notes, polaroids and tiny keepsakes — ideal for heartfelt messages.",
    description: "A vintage-inspired letter box for handwritten notes, polaroids and tiny keepsakes — ideal for heartfelt messages.",
    features: [
      "Keepsake box",
      "Includes stationery set",
      "Ribbon-ready"
    ],
    img: "/images/products/love-letter-box.jpg",
    personalization: [
      "photo",
      "names",
      "date",
      "message"
    ],
    tags: [
      "letter",
      "box",
      "vintage"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 4,
    slug: "couple-mug",
    sku: "LM-0004",
    name: "Couple Mug",
    category: "couple",
    categoryName: "Couple & Love Gifts",
    occasion: "birthday",
    price: 599,
    originalPrice: 899,
    stock: 25,
    badge: null,
    rating: 4,
    reviewCount: 456,
    shortDescription: "A pair of ceramic couple mugs personalized with names or a short love line — perfect for morning rituals together.",
    description: "A pair of ceramic couple mugs personalized with names or a short love line — perfect for morning rituals together.",
    features: [
      "Set of 2 ceramic mugs",
      "Dishwasher safe",
      "Custom print"
    ],
    img: "/images/products/couple-mug.jpg",
    personalization: [
      "names",
      "message",
      "photo"
    ],
    tags: [
      "mug",
      "coffee",
      "set"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  },
  {
    id: 3,
    slug: "name-pendant-bracelet",
    sku: "LM-0003",
    name: "Name Pendant / Bracelet",
    category: "couple",
    categoryName: "Couple & Love Gifts",
    occasion: "valentine",
    price: 999,
    originalPrice: 1499,
    stock: 25,
    badge: "New",
    rating: 5,
    reviewCount: 312,
    shortDescription: "Elegant matching pendants or bracelets engraved with your names — a subtle everyday reminder of togetherness.",
    description: "Elegant matching pendants or bracelets engraved with your names — a subtle everyday reminder of togetherness.",
    features: [
      "Premium metal finish",
      "Custom engraving",
      "Adjustable fit"
    ],
    img: "/images/products/name-pendant-bracelet.jpg",
    personalization: [
      "names",
      "message"
    ],
    tags: [
      "bracelet",
      "jewelry",
      "name"
    ],
    createdAt: "2026-08-14T01:22:55+00:00"
  }
];

/** Products shown on the home page, in the old store's "Featured" order. */
export const FEATURED_IDS = [55, 54, 53, 52, 50, 49, 48, 28];

/** Percent off MRP, rounded (e.g. 26). */
export const discount = (p) => (p.originalPrice > p.price ? Math.round((1 - p.price / p.originalPrice) * 100) : 0);
