// The admin tables that share one list-and-form editor. Table and column names come only from here.
import { paise, whole, imageOk } from './admin';

export type Field = { name: string; label: string; type: 'text' | 'textarea' | 'number' | 'rupees' | 'check' | 'select' | 'image'; options?: string[]; required?: boolean };
export type Resource = { table: string; title: string; note?: string; order: string; show: string; fields: Field[]; stamp?: string };

export const resources: Record<string, Resource> = {
  coupons: { table: 'Coupon', title: 'Coupons', order: 'code', show: 'code', note: 'Percent coupons use a whole number such as 10. Money fields are in rupees; 0 means no limit.', fields: [
    { name: 'code', label: 'Code', type: 'text', required: true }, { name: 'description', label: 'Description', type: 'text' },
    { name: 'type', label: 'Type', type: 'select', options: ['PERCENT', 'FLAT', 'FREE_SHIPPING'] },
    { name: 'value', label: 'Value (percent, or rupees for FLAT)', type: 'number' }, { name: 'minSubtotal', label: 'Minimum order (₹)', type: 'rupees' },
    { name: 'maxDiscount', label: 'Largest discount (₹)', type: 'rupees' }, { name: 'usageLimit', label: 'Total uses', type: 'number' },
    { name: 'perUserLimit', label: 'Uses per customer', type: 'number' }, { name: 'active', label: 'Active', type: 'check' },
  ] },
  banners: { table: 'Banner', title: 'Homepage banners', order: 'placement, "sortOrder"', show: 'title', note: 'A banner appears on the homepage once it has a photo. The first HERO banner replaces the top picture and headline.', fields: [
    { name: 'placement', label: 'Placement', type: 'select', options: ['HERO', 'PROMO', 'GALLERY'] }, { name: 'title', label: 'Title', type: 'text', required: true },
    { name: 'subtitle', label: 'Subtitle', type: 'text' }, { name: 'ctaLabel', label: 'Button text', type: 'text' }, { name: 'href', label: 'Link, such as /shop', type: 'text', required: true },
    { name: 'image', label: 'Photo', type: 'image' }, { name: 'sortOrder', label: 'Position', type: 'number' }, { name: 'active', label: 'Active', type: 'check' },
  ] },
  pages: { table: 'ContentPage', title: 'Pages', order: 'title', show: 'title', stamp: 'updatedAt', note: 'Start a line with "## " for a heading and leave a blank line between paragraphs. Keep the address name as it is: about (Our story), shipping, returns, privacy, terms, cookie-policy, makers, reviews, contact, custom-orders, collections.', fields: [
    { name: 'slug', label: 'Address name', type: 'text', required: true }, { name: 'title', label: 'Title', type: 'text', required: true }, { name: 'body', label: 'Text', type: 'textarea', required: true },
  ] },
  faq: { table: 'Faq', title: 'FAQ', order: '"sortOrder"', show: 'question', fields: [
    { name: 'question', label: 'Question', type: 'text', required: true }, { name: 'answer', label: 'Answer', type: 'textarea', required: true }, { name: 'sortOrder', label: 'Position', type: 'number' },
  ] },
  pincodes: { table: 'PincodeRule', title: 'Delivery pincodes', order: 'prefix', show: 'prefix', note: 'A rule applies to pincodes starting with these digits. The longest match wins. Leave the fee empty to use the standard fee.', fields: [
    { name: 'prefix', label: 'Pincode starts with', type: 'text', required: true }, { name: 'label', label: 'Area name', type: 'text' },
    { name: 'serviceable', label: 'We deliver here', type: 'check' }, { name: 'codAvailable', label: 'Cash on delivery allowed', type: 'check' }, { name: 'fee', label: 'Shipping fee (₹)', type: 'rupees' },
  ] },
};

const LINK = /^(\/(?!\/)|https:\/\/)/;

export function parseResource(r: Resource, form: FormData): { values?: unknown[]; error?: string } {
  const values: unknown[] = [];
  for (const f of r.fields) {
    const raw = String(form.get(f.name) ?? '').trim();
    if (f.required && !raw) return { error: `Enter ${f.label.toLowerCase()}.` };
    if (f.type === 'check') values.push(form.has(f.name));
    else if (f.type === 'number') { const n = whole(raw || '0'); if (n === null) return { error: `${f.label} must be a whole number.` }; values.push(n); }
    else if (f.type === 'rupees') {
      if (!raw) { values.push(f.name === 'fee' ? null : 0); continue; }
      const n = paise(raw); if (n === null) return { error: `${f.label} must be an amount.` }; values.push(n);
    } else if (f.type === 'select') { if (!f.options!.includes(raw)) return { error: `Choose ${f.label.toLowerCase()}.` }; values.push(raw); }
    else if (f.type === 'image' && !imageOk(raw)) return { error: 'Upload a photo or use an https:// address.' };
    else if (f.name === 'href' && !LINK.test(raw)) return { error: 'The link must start with / or https://.' };
    else values.push(f.name === 'code' ? raw.toUpperCase() : raw.slice(0, 20000));
  }
  const type = r.fields.findIndex((f) => f.name === 'type');
  if (r.table === 'Coupon') {
    const value = r.fields.findIndex((f) => f.name === 'value');
    if (values[type] === 'PERCENT' && (values[value] as number) > 90) return { error: 'A percent coupon can be 90 at most.' };
    if (values[type] === 'FLAT') values[value] = (values[value] as number) * 100;
  }
  return { values };
}
