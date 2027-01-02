import { page } from '@/lib/seo';
import { photos } from '@/lib/photos';
import { dbPage } from '@/lib/content-pages';
import Prose from '../components/Prose';
import { CustomForm } from '../components/Forms';
import Shell from '../components/Shell';

export const metadata = page('Custom orders', 'Order a handmade name plate, sign or gift set in your size and colours.', '/custom-orders');
const steps = [
  ['Share your idea', 'Tell us the item, size, colours and date, with a reference picture if you have one.'],
  ['Agree the details', 'We reply with what is possible, the price and the timing.'],
  ['Made for you', 'Work starts once you approve.'],
];
export default async function CustomOrders() {
  const saved = await dbPage('custom-orders');
  return (
    <Shell crumbs={[['Custom orders']]}>
      <div className="page-head"><h1>{saved?.title ?? 'Tell us what you want made'}</h1>{saved ? <Prose body={saved.body} /> : <p>Name plates, signs and gift sets in your size and colours.</p>}</div>
      <ol className="steps section tight">{steps.map(([h, t], i) => <li key={h} className="info-block"><span>{i + 1}</span><h2>{h}</h2><p>{t}</p></li>)}</ol>
      <div className="split even section tight">
        <img className="side-image" src={photos.customA} alt="Illustration of a painted wooden name plate" />
        <CustomForm />
      </div>
    </Shell>
  );
}
