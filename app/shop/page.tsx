import { page } from '@/lib/seo';
import ListingPage from '../components/ListingPage';

export const metadata = page('Shop all', 'Shop handmade décor and gifts, DIY craft kits, mandala bases, colours and craft tools from Craftifue.', '/shop');
export default function Shop() {
  return <ListingPage title="Shop all" text="Finished handmade pieces, kits, bases, colours and tools." crumbs={[['Shop']]} />;
}
