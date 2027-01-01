import type { Metadata } from 'next';
import ListingPage from '../components/ListingPage';

export const metadata: Metadata = { title: 'Search | Craftifue', robots: { index: false } };
export default function Search() {
  return <ListingPage title="Search" search crumbs={[['Search']]} />;
}
