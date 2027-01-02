/** @type {import('next').NextConfig} */
export default {
  // Order tracking is automatic now; old links and bookmarks go to the shopper's orders.
  redirects: async () => [{ source: '/track-an-order', destination: '/account', permanent: false }],
};
