import type { Metadata } from 'next';
import ListingPage from '../components/ListingPage';

export const metadata: Metadata = { title: 'Shop all | Craftifue' };
export default function Shop() {
  return <ListingPage title="Shop all" text="Finished handmade pieces, kits, bases, colours and tools." crumbs={[['Shop']]} />;
}
