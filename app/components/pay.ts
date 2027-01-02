import { confirmPayment, type PayDetails } from '../shop-actions';

type Reply = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
declare global { interface Window { Razorpay?: new (options: object) => { open: () => void } } }

function load() {
  return new Promise<boolean>((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => { s.remove(); resolve(false); };
    document.body.append(s);
  });
}

/** Opens Razorpay and always comes back: to the order page, paid or ready to try again. */
export async function pay(token: string, d: PayDetails, paid?: () => Promise<void>) {
  const done = () => window.location.assign(`/order/${token}`);
  if (!(await load())) return done();
  new window.Razorpay!({
    key: d.key, order_id: d.orderId, amount: d.amount, currency: 'INR', name: 'Craftifue',
    prefill: { name: d.name, email: d.email, contact: d.phone },
    retry: { enabled: true },
    handler: (reply: Reply) => confirmPayment(token, reply).then((ok) => (ok ? paid?.() : undefined)).finally(done),
    modal: { ondismiss: done },
    theme: { color: '#2A2D43' },
  }).open();
}
