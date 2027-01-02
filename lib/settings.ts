import { hasDb, query } from './db';

/** Values the owner edits in admin > Settings. Money is stored there in rupees. */
const ALL_FIELDS = [
  ['whatsappEnabled', 'WhatsApp on the store (buttons, checkout box, messages) (true or false)'], ['shiprocketEnabled', 'Book couriers with Shiprocket from orders (true or false)'],
  ['ordersEnabled', 'Accept orders (true or false)'], ['codEnabled', 'Cash on delivery (true or false)'], ['codFee', 'COD fee (₹)'], ['codMaxOrder', 'Largest COD order (₹, 0 = no limit)'],
  ['shippingFee', 'Shipping fee (₹)'], ['freeShippingAt', 'Free shipping from (₹, 0 = never)'], ['taxInclusive', 'Prices include GST (true or false)'],
  ['announcement', 'Announcement bar (empty to hide)'], ['supportEmail', 'Support email'], ['supportPhone', 'Support phone'], ['whatsapp', 'WhatsApp number'], ['instagram', 'Instagram address'],
  ['businessName', 'Business name'], ['businessAddress', 'Business address'], ['businessState', 'Business state'], ['gstin', 'GSTIN'],
  ['gaId', 'Google Analytics 4 measurement ID (empty = G-TMDMCRC1C7, off to turn it off)'],
  ['giftWrapEnabled', 'Offer gift wrap and a message at checkout (true or false)'], ['giftWrapFee', 'Gift wrap fee (₹, 0 = free)'],
  ['deliveryCheckEnabled', 'Pincode delivery check on product pages (true or false)'], ['stockAlertsEnabled', '"Notify me" on sold-out products (true or false, needs email)'],
  ['merchantFeedEnabled', 'Google Merchant Center product feed at /feed/google.xml (true or false)'],
  ['emailOtpEnabled', 'Sign in with a code sent by email (true or false, needs email)'],
  ['smsOtpEnabled', 'Sign in with a code sent by SMS (true or false, needs Twilio keys on the server; each SMS is charged)'], ['twilioVerifySid', 'Twilio Verify service SID, starts with VA (empty = use or create one named Craftifue)'],
  ['blockRightClickEnabled', 'Block right-click and picture dragging on the shop (true or false; it cannot stop screenshots)'],
  ['googleVerification', 'Google Search Console verification (paste the meta tag or its code)'],
  ['shiprocketPickup', 'Shiprocket pickup location name (as written in Shiprocket)'],
  ['aiAssistantEnabled', 'Shopping assistant on the store (true or false)'], ['aiModel', 'AI model (empty = automatic: Gemini, then ChatGPT, then Claude, by saved key)'], ['aiDailyLimit', 'AI answers per day before the free finder takes over'],
  ['visualSearchEnabled', 'Photo search (true or false, needs an AI key)'], ['recommendationsEnabled', 'Personalised picks (true or false)'],
  ['cartReminderEnabled', 'Email cart reminders (true or false)'], ['cartReminderHours', 'Hours before the first cart reminder'],
  ['whatsappAutoEnabled', 'Send WhatsApp order updates automatically (true or false)'], ['whatsappTemplate', 'Approved WhatsApp template name'],
  ['whatsappSupportEnabled', 'Answer WhatsApp messages automatically (true or false)'],
  ['whatsappOrderText', 'Order update you send by hand. Use {name} {number} {total} {status} {link}'],
  ['whatsappHandoverText', 'Automatic WhatsApp reply when the team has to take over'],
  ['chatGreeting', 'First message in the website chat'],
  ['loyaltyEnabled', 'Loyalty points (true or false)'], ['pointsPer100', 'Points earned per ₹100'], ['pointValuePaise', 'Value of one point in paise'], ['minRedeemPoints', 'Fewest points that can be redeemed'],
  ['silverAt', 'Iron tier (the first level) from (points earned)'], ['goldAt', 'Gold tier from'], ['platinumAt', 'Platinum tier from'],
  ['goldDiscount', 'Gold member discount (percent, 0 = none)'], ['goldFreeShipping', 'Gold members ship free (true or false)'],
  ['platinumDiscount', 'Platinum member discount (percent, 0 = none)'], ['platinumFreeShipping', 'Platinum members ship free (true or false)'],
  ['spendDiscounts', 'Spend discounts as rupees:percent, such as 2000:5, 4000:10 (empty = none)'],
  ['spendDiscountBasis', 'Spend discounts count the current order, or past delivered orders (order or past)'],
  ['saleEarlyHours', 'Hours members get sale codes early (0 = off)'], ['saleEarlyTier', 'Early access starts at tier (Iron, Gold or Platinum)'],
  ['referralPoints', 'Referral points for both people'], ['birthdayPoints', 'Birthday points'],
] as const;
export const SETTING_FIELDS = ALL_FIELDS;
export const LONG_TEXT = ['whatsappOrderText', 'whatsappHandoverText', 'chatGreeting'];
export const isSwitch = (key: string) => /Enabled$|FreeShipping$|^taxInclusive$/.test(key);
export const SETTING_CHOICES: Partial<Record<string, string[]>> = { spendDiscountBasis: ['order', 'past'], saleEarlyTier: ['Iron', 'Gold', 'Platinum'] };

/** The store's Google Analytics 4 property. */
export const GA_ID = 'G-TMDMCRC1C7';

/** Used until the owner saves a value. */
export const SETTING_DEFAULTS: Record<string, string> = {
  giftWrapEnabled: 'false', giftWrapFee: '49', deliveryCheckEnabled: 'false', stockAlertsEnabled: 'false', merchantFeedEnabled: 'false', blockRightClickEnabled: 'true', emailOtpEnabled: 'false', smsOtpEnabled: 'false', twilioVerifySid: '',
  shiprocketPickup: 'Primary', shiprocketEnabled: 'true', whatsappEnabled: 'false', aiAssistantEnabled: 'true', aiDailyLimit: '200', visualSearchEnabled: 'true', recommendationsEnabled: 'true',
  cartReminderEnabled: 'false', cartReminderHours: '4', whatsappAutoEnabled: 'false', whatsappTemplate: 'order_update', whatsappSupportEnabled: 'false',
  loyaltyEnabled: 'false', pointsPer100: '5', pointValuePaise: '50', minRedeemPoints: '100',
  whatsappOrderText: 'Hello {name}, your Craftifue order {number} ({total}) {status}. Details: {link}',
  whatsappHandoverText: 'I have told our team, and they will contact you.',
  chatGreeting: 'Tell me what you need, your budget or who it is for. I can also check your order.',
  silverAt: '0', spendDiscounts: '2000:5, 4000:10', spendDiscountBasis: 'order', saleEarlyHours: '24', saleEarlyTier: 'Iron', goldAt: '2000', platinumAt: '6000', goldDiscount: '0', platinumDiscount: '0', goldFreeShipping: 'false', platinumFreeShipping: 'false', referralPoints: '100', birthdayPoints: '100',
};

export type Settings = Record<(typeof ALL_FIELDS)[number][0], string>;

/** How admin > Settings groups the fields. A test checks that every field is in exactly one tab. */
export const SETTING_TABS: [string, (keyof Settings)[]][] = [
  ['Orders and payment', ['ordersEnabled', 'codEnabled', 'codFee', 'codMaxOrder', 'taxInclusive']],
  ['Shipping', ['shippingFee', 'freeShippingAt', 'shiprocketEnabled', 'shiprocketPickup', 'deliveryCheckEnabled']],
  ['Protection', ['blockRightClickEnabled']], ['Sign-in', ['emailOtpEnabled', 'smsOtpEnabled', 'twilioVerifySid']],
  ['Extra features', ['giftWrapEnabled', 'giftWrapFee', 'stockAlertsEnabled', 'merchantFeedEnabled']],
  ['WhatsApp', ['whatsappEnabled', 'whatsapp', 'whatsappAutoEnabled', 'whatsappTemplate', 'whatsappSupportEnabled', 'whatsappOrderText', 'whatsappHandoverText']],
  ['Assistant and search', ['aiAssistantEnabled', 'chatGreeting', 'visualSearchEnabled', 'recommendationsEnabled', 'aiModel', 'aiDailyLimit']],
  ['Email and marketing', ['cartReminderEnabled', 'cartReminderHours', 'announcement', 'gaId', 'googleVerification']],
  ['Rewards and discounts', ['loyaltyEnabled', 'pointsPer100', 'pointValuePaise', 'minRedeemPoints', 'silverAt', 'goldAt', 'platinumAt', 'goldDiscount', 'goldFreeShipping', 'platinumDiscount', 'platinumFreeShipping', 'spendDiscounts', 'spendDiscountBasis', 'saleEarlyHours', 'saleEarlyTier', 'referralPoints', 'birthdayPoints']],
  ['Business details', ['businessName', 'businessAddress', 'businessState', 'gstin', 'supportEmail', 'supportPhone', 'instagram']],
];

export async function getSettings(): Promise<Settings> {
  const rows = hasDb() ? await query<{ key: string; value: string }>('select key, value from "Setting"') : [];
  const all = { ...Object.fromEntries(ALL_FIELDS.map(([k]) => [k, SETTING_DEFAULTS[k] ?? ''])), ...Object.fromEntries(rows.map((r) => [r.key, r.value])) } as Settings;
  // An empty saved box means the store's own property; "off" is not a valid ID, so nothing loads.
  return { ...all, gaId: all.gaId || GA_ID };
}
