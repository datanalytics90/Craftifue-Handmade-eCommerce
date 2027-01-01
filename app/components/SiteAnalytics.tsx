'use client';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';

/** Reset links carry a token, so that page is never reported. */
export default function SiteAnalytics() {
  const skipReset = <T extends { url: string }>(event: T) => (event.url.includes('/reset-password') ? null : event);
  return (
    <>
      <Analytics beforeSend={skipReset} />
      <SpeedInsights beforeSend={skipReset} />
    </>
  );
}
