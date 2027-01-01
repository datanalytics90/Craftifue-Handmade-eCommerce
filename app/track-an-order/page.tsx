import { page } from '@/lib/seo';
import Shell from '../components/Shell';
import TrackForm from './TrackForm';

export const metadata = page('Track an order', 'Check the status of your Craftifue order with your order number and email.', '/track-an-order');
export default function Page() {
  return <Shell crumbs={[['Track an order']]}><div className="page-head"><h1>Track an order</h1></div><div className="section tight account"><TrackForm /></div></Shell>;
}
