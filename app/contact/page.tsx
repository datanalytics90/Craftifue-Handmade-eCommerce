import { page } from '@/lib/seo';
import { getSettings } from '@/lib/settings';
import { dbPage } from '@/lib/content-pages';
import Prose from '../components/Prose';
import { ContactForm } from '../components/Forms';
import Shell from '../components/Shell';

export const metadata = page('Contact', 'Ask Craftifue about a handmade piece, a DIY kit or your order.', '/contact');
export default async function Contact() {
  const [s, saved] = await Promise.all([getSettings(), dbPage('contact')]);
  return (
    <Shell crumbs={[['Contact']]}>
      <div className="page-head"><h1>{saved?.title ?? 'Contact'}</h1>{saved ? <Prose body={saved.body} /> : <p>Questions about a piece, a kit or an order.</p>}</div>
      <div className="split even section tight">
        <div className="info-block">
          <h2>Reach us</h2>
          {s.supportEmail && <p><a href={`mailto:${s.supportEmail}`}>{s.supportEmail}</a></p>}
          {s.supportPhone && <p><a href={`tel:${s.supportPhone}`}>{s.supportPhone}</a></p>}
          {s.whatsappEnabled === 'true' && /^\d{10,15}$/.test(s.whatsapp) && <p><a href={`https://wa.me/${s.whatsapp}`} rel="noreferrer">WhatsApp us</a></p>}
          {s.businessAddress && <p>{s.businessAddress}</p>}
        </div>
        <ContactForm />
      </div>
    </Shell>
  );
}
