import { hasDb, query } from './db';

/** Values the owner edits in admin > Settings. Money is stored there in rupees. */
export const SETTING_FIELDS = [
  ['ordersEnabled', 'Accept orders (true or false)'], ['codEnabled', 'Cash on delivery (true or false)'], ['codFee', 'COD fee (₹)'], ['codMaxOrder', 'Largest COD order (₹, 0 = no limit)'],
  ['shippingFee', 'Shipping fee (₹)'], ['freeShippingAt', 'Free shipping from (₹, 0 = never)'], ['taxInclusive', 'Prices include GST (true or false)'],
  ['announcement', 'Announcement bar (empty to hide)'], ['supportEmail', 'Support email'], ['supportPhone', 'Support phone'], ['whatsapp', 'WhatsApp number'], ['instagram', 'Instagram address'],
  ['businessName', 'Business name'], ['businessAddress', 'Business address'], ['businessState', 'Business state'], ['gstin', 'GSTIN'],
  ['gaId', 'Google Analytics 4 measurement ID (G-XXXXXXXXXX, empty to turn off)'],
] as const;

export type Settings = Record<(typeof SETTING_FIELDS)[number][0], string>;

export async function getSettings(): Promise<Settings> {
  const rows = hasDb() ? await query<{ key: string; value: string }>('select key, value from "Setting"') : [];
  return { ...Object.fromEntries(SETTING_FIELDS.map(([k]) => [k, ''])), ...Object.fromEntries(rows.map((r) => [r.key, r.value])) } as Settings;
}
