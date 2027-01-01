// Editorial and policy copy. Anything the Client has not supplied is listed as "to be confirmed"; nothing is invented.
export type InfoPage = {
  title: string; intro: string; image?: string;
  blocks?: { heading: string; text: string }[];
  faq?: { q: string; a: string }[];
  pending?: string[];
};

export const infoPages: Record<string, InfoPage> = {
  'our-story': {
    title: 'Our story', image: '/photos/artisan.webp',
    intro: 'Craftifue brings together finished handmade pieces and the materials to make your own.',
    blocks: [
      { heading: 'Made by hand', text: 'Colour, grain and finish vary a little from piece to piece. That is how you know a hand was there.' },
      { heading: 'Made by you', text: 'Bases, colours, tools and kits for a first mandala, coaster or diya.' },
    ],
    pending: ['The founding story', 'Who makes the pieces and where', 'Materials and sourcing'],
  },
  makers: { title: 'Makers', intro: 'Maker profiles will appear here once makers have agreed to be featured.', pending: ['Maker names, photos and biographies'] },
  reviews: { title: 'Reviews', intro: 'There are no reviews yet. Reviews from customers will appear here after they are checked.', pending: ['Review submission, which needs accounts and moderation'] },
  faq: {
    title: 'Questions', intro: 'Common questions about handmade pieces and DIY kits.',
    faq: [
      { q: 'Will my piece look exactly like the picture?', a: 'Handmade pieces vary slightly in colour, texture and finish. The pictures on this demo site are illustrations, not photos of actual stock.' },
      { q: 'Can I order something in my own size or colours?', a: 'Use the custom order form to describe your idea. The form is not connected yet, so nothing is sent.' },
      { q: 'Can I pay online?', a: 'Not yet. Payments are not switched on, and no order is placed from this site.' },
    ],
    pending: ['Delivery times, returns and care answers'],
  },
  'shipping-and-delivery': { title: 'Shipping and delivery', intro: 'Our shipping rules are being finalised.', pending: ['Regions served', 'Delivery estimates and costs', 'Dispatch times', 'How to track a parcel', 'Restrictions'] },
  'returns-and-refunds': { title: 'Returns and refunds', intro: 'Our returns policy is being finalised.', pending: ['Eligibility and timelines', 'How to return an item', 'Rules for custom and made-to-order pieces'] },
  'privacy-policy': { title: 'Privacy policy', intro: 'The approved privacy notice is not published yet. The forms on this site do not send or store what you type. Your cart is kept in your own browser. Anonymous visit statistics are collected with Vercel Web Analytics.', pending: ['The approved privacy notice'] },
  'terms-and-conditions': { title: 'Terms and conditions', intro: 'Terms are being prepared. No purchases can be made on this site yet.', pending: ['Purchase, payment and liability terms'] },
  'cookie-policy': { title: 'Cookie policy', intro: 'This site keeps your cart in your browser storage. Vercel Web Analytics measures visits without cookies.', pending: ['The approved cookie policy'] },
  'track-an-order': { title: 'Track an order', intro: 'Order tracking starts when online orders open.' },
  account: { title: 'Your account', intro: 'Sign-in, addresses and order history are not available yet. They arrive with online ordering.' },
};
