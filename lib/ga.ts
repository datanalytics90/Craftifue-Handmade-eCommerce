// Google Analytics 4 shopping events. Only product and order figures are sent, never who the buyer is.
type Sold = { slug: string; name: string; price: number; quantity: number; category?: string; variantName?: string };
declare global { interface Window { gtag?: (...args: unknown[]) => void } }

/** Money is integer paise in the store and rupees in Analytics. */
export function ecommerce(lines: Sold[]) {
  return {
    currency: 'INR',
    value: lines.reduce((n, l) => n + l.price * l.quantity, 0) / 100,
    items: lines.map((l) => ({
      item_id: l.slug, item_name: l.name, price: l.price / 100, quantity: l.quantity,
      ...(l.category ? { item_category: l.category } : {}),
      ...(l.variantName && l.variantName !== 'Standard' ? { item_variant: l.variantName } : {}),
    })),
  };
}

export function purchase(number: string, q: { lines: Sold[]; total: number; shippingFee: number; codFee: number; giftFee?: number; tax: number; couponCode: string | null }) {
  return {
    ...ecommerce(q.lines), transaction_id: number, value: (q.total - q.shippingFee - q.codFee - (q.giftFee ?? 0)) / 100,
    shipping: (q.shippingFee + q.codFee) / 100, tax: q.tax / 100, ...(q.couponCode ? { coupon: q.couponCode } : {}),
  };
}

/** Resolves once Analytics has taken the event, and in any case within a second or so, so no page waits on it. */
export function gaEvent(name: string, params: object): Promise<void> {
  return new Promise((resolve) => {
    const giveUp = setTimeout(resolve, 1200);
    const done = () => { clearTimeout(giveUp); resolve(); };
    // The Analytics snippet loads after the page, so an early event waits for it.
    const send = (tries: number) => {
      if (window.gtag) return window.gtag('event', name, { ...params, event_callback: done, event_timeout: 1000 });
      if (tries) setTimeout(() => send(tries - 1), 200);
    };
    send(25);
  });
}
