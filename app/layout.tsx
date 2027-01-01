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

export const metadata: Metadata = {
  title: 'Craftifue | Handmade pieces and DIY craft kits',
  description: 'Handmade décor and gifts, DIY kits, mandala bases, colours and craft tools.',
};

export const revalidate = 60;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { announcement } = await getSettings();
  return (
    <html lang="en-IN">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        {announcement && <Chrome><p className="announce">{announcement}</p></Chrome>}
        <CatalogProvider products={await getCatalog()}>{children}</CatalogProvider>
        <Chrome><Footer /></Chrome>
        <SiteAnalytics />
      </body>
    </html>
  );
}
