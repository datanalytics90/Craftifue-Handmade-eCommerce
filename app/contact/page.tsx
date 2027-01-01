import type { Metadata } from 'next';
import { footer } from '@/lib/content';
import { ContactForm } from '../components/Forms';
import Shell from '../components/Shell';

export const metadata: Metadata = { title: 'Contact | Craftifue' };
export default function Contact() {
  return (
    <Shell crumbs={[['Contact']]}>
      <div className="page-head"><h1>Contact</h1><p>Questions about a piece, a kit or an order.</p></div>
      <div className="split even section tight">
        <div className="info-block">
          <h2>Reach us</h2>
          <p>{footer.email ?? 'Business email to be added'}</p>
          <p>{footer.phone ?? 'Phone number to be added'}</p>
          <p>Opening hours to be added</p>
        </div>
        <ContactForm />
      </div>
    </Shell>
  );
}
