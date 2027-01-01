import Script from 'next/script';
import { gaSnippet, isGaId } from '@/lib/analytics';

/** Off until a measurement ID is saved in admin > Settings. */
export default function GoogleAnalytics({ id }: { id: string }) {
  return isGaId(id) ? <Script id="ga4" strategy="afterInteractive">{gaSnippet(id)}</Script> : null;
}
