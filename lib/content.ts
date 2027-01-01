// Homepage copy and links. Moves to the CMS (homepage_sections) in phase 4.
// Nothing here is a verified business claim; proof points stay null until the Client supplies them.
export const nav = [
  { label: 'Shop', href: '/shop' },
  { label: 'Bestsellers', href: '/bestsellers' },
  { label: 'Collections', href: '/collections' },
  { label: 'Reviews', href: '/reviews' },
  { label: 'Custom orders', href: '/custom-orders' },
];

export const hero = {
  headline: 'Made by hand',
  cta: { label: 'Explore the shop', href: '/shop' },
  story: { label: 'Watch our process', href: '/our-story' },
  card: { tag: 'Handmade and DIY', title: 'Finished by hand, or made by you' },
  aside: { title: 'Start with one colour', text: 'Kits, bases and colours for your first mandala, coaster or diya.' },
};

export const benefits = [
  { icon: 'diya', text: 'Festive pieces, painted by hand' },
  { icon: 'mandala', text: 'Mandala bases, ready to dot' },
  { icon: 'brush', text: 'Colours and tools in one place' },
  { icon: 'gift', text: 'Personalised gifts to order' },
];

export const intro = {
  tag: 'Why handmade',
  headline: 'Craft that keeps the marks of its maker',
  text: 'Colour, grain and finish vary a little from piece to piece. That is how you know a hand was there.',
  card: 'Pick a base, choose your colours, make it yours',
  proof: null as null | { value: string; label: string },
};

export const feature = {
  headline: 'Slow work for homes that notice',
  side: [
    { title: 'Wall décor', href: '/collections' },
    { title: 'Festive pieces', href: '/collections' },
  ],
  proof: [] as { value: string; label: string }[],
};

export const custom = {
  tag: 'Custom orders',
  headline: 'Tell us what you want made',
  text: 'Name plates, signs and gift sets in your size and colours. Share your idea and we reply with what is possible, the price and the timing.',
  aside: 'A gift with their name on it',
  card: { title: 'Made to your brief', text: 'Send dimensions, colours and a reference photo.' },
  cta: { label: 'Start a custom order', href: '/custom-orders' },
};

export const footer = {
  email: null as string | null,
  phone: null as string | null,
  columns: [
    { title: 'Shop', links: ['All products', 'DIY kits', 'Bases and blanks', 'New arrivals'] },
    { title: 'Company', links: ['Our story', 'Makers', 'Reviews', 'Contact'] },
    { title: 'Support', links: ['FAQ', 'Shipping and delivery', 'Returns and refunds', 'Track an order'] },
  ],
  policies: ['Privacy policy', 'Terms and conditions', 'Cookie policy'],
};
