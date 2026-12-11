// data/journal.js
// -----------------------------------------------------------------------------
// Gifting Journal posts (/journal). Ported from the existing store's blog
// (3 posts, Dec 2026), with the shop name changed to Prakritik.
//
// Body format: a list of blocks so the page can style each one.
//   { p: 'text' }               paragraph (may contain **bold**)
//   { h: 'heading' }            sub-heading
//   { list: ['**Lead:** text'] } bullet list
//   { quote: 'text' }           pull quote
// `products`: slugs shown under the post as "Gifts from this story".
// -----------------------------------------------------------------------------
export const POSTS = [
  {
    slug: 'the-art-of-luxury-gift-hamper-curation',
    title: 'The Art of Curating a Luxury Couple Gift Hamper',
    excerpt: 'Our studio formula for balancing fragrance, indulgence and keepsake value in every hamper.',
    date: '2026-12-03',
    readMinutes: 2,
    category: 'Personalised Gifting',
    tags: ['Gift Hampers', 'Wedding Gifts', 'Luxury Gifting'],
    img: '/images/products/anniversary-gift-hamper.jpg',
    body: [
      { p: 'When someone lifts the lid of a curated gift hamper, the first three seconds set the emotional tone. At Prakritik, we design every hamper around a simple three-part balance.' },
      { h: 'The three-layer hamper formula' },
      { p: '**Layer 1, the keepsake anchor:** choose one lasting piece, like an engraved lamp, photo frame or ceramic diffuser, that stays on their bedside table long after the celebration.' },
      { p: '**Layer 2, the sensory ritual:** add a soothing fragrance note such as a botanical candle or aroma oil to create an instant atmosphere.' },
      { p: '**Layer 3, the sweet indulgence:** finish with small-batch artisan chocolates so the hamper can be enjoyed together the very same evening.' },
      { p: 'Need custom wedding return hampers or bulk anniversary gifting? Send us your requirement on the corporate orders page and we’ll tailor every ribbon and card to your theme.' },
    ],
    products: ['anniversary-gift-hamper', 'valentine-velvet-chocolate-candle-hamper', 'bride-groom-hamper', 'wedding-return-gifts'],
  },
  {
    slug: '5-candlelit-date-night-rituals-for-busy-couples',
    title: '5 Candlelit Date-Night Rituals for Busy Couples at Home',
    excerpt: 'Turn an ordinary Friday evening into an unhurried celebration, right in your living room.',
    date: '2026-12-01',
    readMinutes: 2,
    category: 'Romantic Ideas',
    tags: ['Date Night', 'Scented Candles', 'Couples'],
    img: '/images/products/champagne-rose-votive-candle-trio-set.jpg',
    body: [
      { p: 'Between work deadlines and packed weekends, romance often gets postponed to “someday.” Here are five simple rituals that turn an ordinary Friday evening at home into a celebration.' },
      {
        list: [
          '**Set the scent first:** light a rose, peony or lavender diffuser 20 minutes before dinner so the room feels calmer the moment you step in.',
          '**Phones in another room:** ninety uninterrupted minutes beats four distracted hours every single time.',
          '**Curate a nostalgia playlist:** queue five songs from the year you first met and cook or unbox dessert together.',
          '**Exchange mini surprise notes:** tuck a small handwritten card inside a hamper or under their coffee mug for the next morning.',
          '**End with a tasting ritual:** pair artisan dark chocolates with warm chamomile tea or sparkling cider by candlelight.',
        ],
      },
      { p: 'Small intentional evenings build deeper closeness than once-a-year grand gestures, and keep the spark effortless all year long.' },
    ],
    products: ['romantic-date-night-box', 'rose-peony-luxury-scented-jar-candle', 'lavender-french-rose-reed-diffuser-set', 'artisan-heart-praline-truffle-chocolate-box'],
  },
  {
    slug: 'how-to-choose-the-perfect-personalized-anniversary-gift',
    title: 'How to Choose the Perfect Personalised Anniversary Gift',
    excerpt: 'From engraved keepsakes to candlelit hampers: how to pick a gift that feels deeply personal.',
    date: '2026-11-29',
    readMinutes: 2,
    category: 'Anniversary Guides',
    tags: ['Anniversary', 'Personalised Gifts', 'Keepsakes'],
    img: '/images/products/personalized-couple-led-lamp.jpg',
    body: [
      { p: 'The most memorable anniversary gifts are rarely the loudest or most extravagant. They are the ones that whisper, “I remember the little details that make us, us.”' },
      { h: '1. Anchor the gift around a shared milestone' },
      { p: 'Think back to the song that played on your first road trip, the place you met, or the handwritten note you never threw away. Turning a private memory into a keepsake transforms an everyday object into an heirloom.' },
      { h: '2. Pair sensory comfort with personalisation' },
      { p: 'Layering textures and scents lifts any unboxing. Combine an engraved frame or custom photo piece with hand-poured candles and artisan chocolates so your partner experiences the gift with every sense.' },
      { quote: 'A thoughtful gift doesn’t just mark the date on a calendar. It brings back the warmth of the day you fell in love.' },
      { h: '3. Never skip the handwritten note' },
      { p: 'Every Prakritik order can include a personal gift message. Take three quiet minutes to write two honest sentences about what you loved most about the past year together. It is almost always the part they keep forever.' },
    ],
    products: ['personalized-couple-led-lamp', 'spotify-song-frame', 'anniversary-memory-box', 'couple-photo-frame'],
  },
];
