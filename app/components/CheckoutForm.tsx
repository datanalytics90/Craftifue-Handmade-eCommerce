'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ecommerce, gaEvent, purchase } from '@/lib/ga';
import { formatINR } from '@/lib/money';
import { EMAIL, MOBILE, NAME, PINCODE, TEXT } from '@/lib/fields';
import type { Quote, Shipping } from '@/lib/orders';
import { getQuote, placeOrder } from '../shop-actions';
import { pay } from './pay';
import { Track } from './Extras';
import { useCart } from './useCart';

const FIELDS: [keyof Shipping, string, string, boolean][] = [
  ['name', 'Full name', 'name', true], ['phone', 'Mobile number', 'tel', true], ['line1', 'House, street', 'address-line1', true], ['line2', 'Area (optional)', 'address-line2', false],
  ['landmark', 'Landmark (optional)', 'off', false], ['city', 'City', 'address-level2', true], ['state', 'State', 'address-level1', true], ['pincode', 'Pincode', 'postal-code', true],
];

const RULES: Partial<Record<keyof Shipping, object>> = { name: NAME, phone: MOBILE, line1: TEXT, city: TEXT, state: TEXT, pincode: PINCODE };

export default function CheckoutForm({ email: saved, address, whatsappOn }: { email: string; address: Partial<Shipping>; whatsappOn: boolean }) {
  const { cart, ready, update } = useCart();
  const [form, setForm] = useState<Record<string, string>>({ email: saved, ...(address as Record<string, string>) });
  const [coupon, setCoupon] = useState('');
  const [code, setCode] = useState('');
  const [method, setMethod] = useState<'RAZORPAY' | 'COD'>('RAZORPAY');
  const [q, setQ] = useState<(Quote & { online: boolean }) | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [whatsapp, setWhatsapp] = useState(false);
  const [gift, setGift] = useState(false);
  const [giftMessage, setGiftMessage] = useState('');
  const key = useRef('');
  const pincode = form.pincode?.length === 6 ? form.pincode : '';
  const cartJson = JSON.stringify(cart);

  useEffect(() => {
    if (!ready || busy) return;
    let current = true;
    getQuote(JSON.parse(cartJson), code, pincode, method, gift).then((next) => {
      if (!current) return;
      setQ(next);
      if (next && !next.online && method === 'RAZORPAY') setMethod('COD');
    });
    return () => { current = false; };
  }, [ready, busy, cartJson, code, pincode, method, gift]);

  const started = useRef(false);
  useEffect(() => {
    if (!q?.ordering || !q.lines.length || started.current) return;
    started.current = true;
    void gaEvent('begin_checkout', ecommerce(q.lines));
  }, [q]);

  if (!ready || (!q && cart.length)) return <div className="section tight"><p>Loading your order…</p></div>;
  if (!q || !cart.length) return <div className="section tight empty"><p>Your cart is empty.</p><Link className="pill pill-ink" href="/shop">Browse the shop</Link></div>;
  if (!q.ordering) return <div className="section tight"><p className="notice">We are not taking orders right now. Your cart is saved in this browser.</p></div>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    key.current ||= crypto.randomUUID();
    const { email, ...shipping } = form;
    const result = await placeOrder({ cart, coupon: code, method, email: email ?? '', shipping: shipping as Shipping, key: key.current, whatsapp, gift: gift ? { message: giftMessage } : undefined }).catch(() => ({ error: 'Connection lost. Press the button again; you will not be charged twice.' }));
    if ('error' in result) { setError(result.error); setBusy(false); return; }
    update(() => []);
    // Order pages send nothing to Analytics (their address is private), so the sale is reported from here.
    const sale = purchase(result.number, q!);
    if (result.pay) await pay(result.token, result.pay, () => gaEvent('purchase', sale));
    else { if (method === 'COD') await gaEvent('purchase', sale); window.location.assign(`/order/${result.token}`); }
  }

  const noMethod = !q.online && !q.codOk;
  return (
    <form className="split section tight" onSubmit={submit}>
      <Track type="checkout_start" once="checkout" />
      <div className="checkout-fields">
        <h2>Delivery details</h2>
        <label className="field">Email<input type="email" {...EMAIL} autoComplete="email" value={form.email ?? ''} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        {FIELDS.map(([name, label, auto, required]) => (
          <label key={name} className="field">{label}
            <input required={required} maxLength={200} {...RULES[name]} autoComplete={auto} inputMode={name === 'pincode' || name === 'phone' ? 'numeric' : undefined} value={form[name] ?? ''} onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
          </label>
        ))}
        {whatsappOn && <label className="choice"><input type="checkbox" checked={whatsapp} onChange={(e) => setWhatsapp(e.target.checked)} /> Send me order updates on WhatsApp</label>}
        {q.giftOffer !== null && <>
          <label className="choice"><input type="checkbox" checked={gift} onChange={(e) => setGift(e.target.checked)} /> Gift wrap this order {q.giftOffer ? `(${formatINR(q.giftOffer)})` : '(free)'}</label>
          {gift && <label className="field">Message for the gift card (optional)<textarea rows={3} maxLength={200} value={giftMessage} onChange={(e) => setGiftMessage(e.target.value)} /></label>}
        </>}
        <h2>Payment</h2>
        {q.online && <label className="choice"><input type="radio" name="method" checked={method === 'RAZORPAY'} onChange={() => setMethod('RAZORPAY')} /> UPI, card, net banking or wallet</label>}
        {q.codOk && <label className="choice"><input type="radio" name="method" checked={method === 'COD'} onChange={() => setMethod('COD')} /> Cash on delivery</label>}
        {!q.online && <p>Online payment is not switched on yet.</p>}
        {!q.codOk && <p>Cash on delivery is not available for this order.</p>}
      </div>
      <aside className="summary">
        <h2>Your order</h2>
        <ul className="mini">{q.lines.map((l) => <li key={l.variantId + l.note}><span>{l.name}{l.variantName !== 'Standard' && `, ${l.variantName}`} × {l.quantity}</span><b>{formatINR(l.price * l.quantity)}</b></li>)}</ul>
        <div className="coupon">
          <input aria-label="Coupon code" placeholder="Coupon code" value={coupon} onChange={(e) => setCoupon(e.target.value)} />
          <button type="button" className="pill pill-ink small" onClick={() => setCode(coupon.trim())}>Apply</button>
        </div>
        <p role="status">{q.couponMessage}</p>
        <dl>
          <div><dt>Subtotal</dt><dd>{formatINR(q.subtotal)}</dd></div>
          {q.discount > q.memberDiscount && <div><dt>Discount</dt><dd>−{formatINR(q.discount - q.memberDiscount)}</dd></div>}
          {q.memberDiscount > 0 && <div><dt>{q.discountLabel}</dt><dd>−{formatINR(q.memberDiscount)}</dd></div>}
          <div><dt>Shipping</dt><dd>{q.shippingFee ? formatINR(q.shippingFee) : 'Free'}</dd></div>
          {q.codFee > 0 && <div><dt>Cash on delivery fee</dt><dd>{formatINR(q.codFee)}</dd></div>}
          {q.giftFee > 0 && <div><dt>Gift wrap</dt><dd>{formatINR(q.giftFee)}</dd></div>}
          <div><dt>{q.taxInclusive ? 'GST included' : 'GST'}</dt><dd>{formatINR(q.tax)}</dd></div>
          <div className="grand"><dt>Total</dt><dd>{formatINR(q.total)}</dd></div>
        </dl>
        {q.nudge && <p className="nudge">{q.nudge}</p>}
        <p role="alert" className="error">{error || q.errors[0]}</p>
        <button className="pill pill-ink" disabled={busy || q.errors.length > 0 || noMethod}>{busy ? 'Please wait…' : method === 'COD' ? 'Place order' : 'Pay now'}</button>
        <Link className="link" href="/cart">Edit cart</Link>
      </aside>
    </form>
  );
}
