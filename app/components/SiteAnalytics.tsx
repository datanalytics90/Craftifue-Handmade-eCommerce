'use client';
import { Analytics } from '@vercel/analytics/next';

/** Reset links carry a token, so that page is never reported. */
export default function SiteAnalytics() {
  return <Analytics beforeSend={(event) => (event.url.includes('/reset-password') ? null : event)} />;
}
