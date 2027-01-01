import type { Metadata } from 'next';
import Shell from '../components/Shell';
import TrackForm from './TrackForm';

export const metadata: Metadata = { title: 'Track an order | Craftifue' };
export default function Page() {
  return <Shell crumbs={[['Track an order']]}><div className="page-head"><h1>Track an order</h1></div><div className="section tight account"><TrackForm /></div></Shell>;
}
