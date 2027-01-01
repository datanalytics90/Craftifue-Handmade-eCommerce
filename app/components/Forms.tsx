'use client';
import Link from 'next/link';
import { cartTotals } from '@/lib/cart';
import { demoProducts } from '@/lib/catalog';
import { formatINR } from '@/lib/money';
import { validateCheckout, validateContact, validateCustom } from '@/lib/validate';
import Form, { type Field } from './Form';
import { useCart } from './useCart';

const who: Field[] = [
  { name: 'name', label: 'Full name', auto: 'name' },
  { name: 'email', label: 'Email', type: 'email', auto: 'email' },
  { name: 'phone', label: 'Mobile number', type: 'tel', auto: 'tel-national' },
];
const notSent = <><h2>Not sent</h2><p>Your details are filled in correctly, but this form is not connected yet. Nothing was sent or saved.</p></>;

export const CustomForm = () => (
  <Form submit="Check my request" validate={validateCustom} done={notSent} consent="You may contact me about this request."
    fields={[...who,
      { name: 'productType', label: 'What would you like made?' },
      { name: 'details', label: 'Describe your idea', area: true },
      { name: 'dimensions', label: 'Size', optional: true },
      { name: 'colour', label: 'Colours or material', optional: true },
      { name: 'budget', label: 'Budget in ₹', type: 'number', optional: true },
      { name: 'date', label: 'Needed by', type: 'date', optional: true },
      { name: 'reference', label: 'Reference image, up to 5 MB', type: 'file', accept: 'image/*', optional: true, wide: true },
    ]} />
);

export const ContactForm = () => (
  <Form submit="Check my message" validate={validateContact} done={notSent} consent="You may reply to me by email."
    fields={[who[0], who[1], { name: 'message', label: 'Message', area: true }]} />
);

export function Checkout() {
  const { cart, ready } = useCart();
  const { lines, subtotal } = cartTotals(cart, demoProducts);
  if (!ready) return <div className="section tight"><p>Loading your cart…</p></div>;
  if (!lines.length) return <div className="section tight empty"><p>Your cart is empty, so there is nothing to check out.</p><Link className="pill pill-ink" href="/shop">Browse the shop</Link></div>;
  return (
    <div className="split section tight">
      <div>
        <p className="notice">Preview only. Payments are switched off: no order is placed and no money is taken.</p>
        <Form submit="Check my details" validate={validateCheckout} consent="I have read the terms and privacy notice."
          done={<><h2>Details look good</h2><p>This is where payment would start. No order was placed, and your details were not sent or saved.</p><Link className="pill pill-ink" href="/cart">Back to cart</Link></>}
          fields={[...who,
            { name: 'line1', label: 'Address', auto: 'street-address', wide: true },
            { name: 'city', label: 'City', auto: 'address-level2' },
            { name: 'state', label: 'State', auto: 'address-level1' },
            { name: 'pin', label: 'PIN code', auto: 'postal-code' },
          ]} />
      </div>
      <aside className="summary">
        <h2>Your order</h2>
        <dl>
          {lines.map((l) => <div key={l.product.slug}><dt>{l.product.name} × {l.qty}</dt><dd>{formatINR(l.total)}</dd></div>)}
          <div><dt>Subtotal</dt><dd>{formatINR(subtotal)}</dd></div>
          <div><dt>Shipping and tax</dt><dd>To be confirmed</dd></div>
        </dl>
        <Link href="/terms-and-conditions" className="link">Terms</Link> <Link href="/privacy-policy" className="link">Privacy</Link>
      </aside>
    </div>
  );
}
