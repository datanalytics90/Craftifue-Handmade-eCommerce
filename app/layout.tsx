import type { Metadata } from 'next';
import { Analytics } from '@vercel/analytics/next';
import '@fontsource/instrument-serif';
import '@fontsource-variable/montserrat';
import '@fontsource/lato/400.css';
import '@fontsource/lato/700.css';
import '@fontsource/dancing-script/700.css';
import './globals.css';
import Footer from './components/Footer';
import Reveal from './components/Reveal';

export const metadata: Metadata = {
  title: 'Craftifue | Handmade pieces and DIY craft kits',
  description: 'Handmade décor and gifts, DIY kits, mandala bases, colours and craft tools.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        {children}
        <Footer />
        <Reveal />
        <Analytics />
      </body>
    </html>
  );
}
