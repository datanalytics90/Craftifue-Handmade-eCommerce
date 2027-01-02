import type { Metadata } from 'next';
import '@fontsource-variable/fraunces/opsz.css';
import '@fontsource-variable/montserrat';
import '@fontsource/lato/400.css';
import '@fontsource/lato/700.css';
import '@fontsource/dancing-script/700.css';
import './globals.css';
import { getCatalog } from '@/lib/store';
import { getSettings } from '@/lib/settings';
import CatalogProvider from './components/Catalog';
import Chrome from './components/Chrome';
import Footer from './components/Footer';
import SiteAnalytics from './components/SiteAnalytics';
import GoogleAnalytics from './components/GoogleAnalytics';
import JsonLd from './components/JsonLd';
import Assistant from './components/Assistant';
import NoRightClick from './components/NoRightClick';
import Motion from './components/Motion';
import { CompareBar } from './components/Extras';
import { siteUrl } from '@/lib/mail';
import { verificationCode } from '@/lib/seo';
import { photos } from '@/lib/photos';

const defaults: Metadata = {
  metadataBase: new URL(siteUrl()),
  openGraph: { siteName: 'Craftifue', locale: 'en_IN', type: 'website', images: [photos.hero] },
  twitter: { card: 'summary_large_image' },
  title: 'Craftifue | Handmade pieces and DIY craft kits',
  description: 'Shop handmade décor and gifts, DIY craft kits, mandala bases, colours and craft tools online at Craftifue.',
};

export async function generateMetadata(): Promise<Metadata> {
  const google = verificationCode((await getSettings()).googleVerification);
  return google ? { ...defaults, verification: { google } } : defaults;
}

export const revalidate = 60;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { announcement, gaId, blockRightClickEnabled } = await getSettings();
  const url = siteUrl();
  return (
    <html lang="en-IN">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        {announcement && <Chrome><p className="announce">{announcement}</p></Chrome>}
        <CatalogProvider products={await getCatalog()}>
          {children}
          <Chrome><CompareBar /><Assistant /><Motion /></Chrome>
        </CatalogProvider>
        <Chrome><Footer />{blockRightClickEnabled === 'true' && <NoRightClick />}</Chrome>
        <SiteAnalytics />
        <GoogleAnalytics id={gaId} />
        <JsonLd data={{ '@context': 'https://schema.org', '@graph': [
          { '@type': 'Organization', name: 'Craftifue', url, logo: `${url}/brand/logo.png` },
          { '@type': 'WebSite', name: 'Craftifue', url },
        ] }} />
      </body>
    </html>
  );
}
