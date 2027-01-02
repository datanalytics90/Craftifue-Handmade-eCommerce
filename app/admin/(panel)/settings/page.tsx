import { requireAdmin } from '@/lib/auth';
import { razorpayReady } from '@/lib/razorpay';
import { emailReady, siteUrl } from '@/lib/mail';
import { supportKeys } from '@/lib/whatsapp-support';
import { whatsappReady } from '@/lib/whatsapp';
import { shiprocketReady } from '@/lib/shiprocket';
import { adminEmail } from '@/lib/notify';
import { getSettings, isSwitch, LONG_TEXT, SETTING_CHOICES, SETTING_FIELDS, SETTING_TABS } from '@/lib/settings';
import SettingsTabs, { type Tab } from './SettingsTabs';

const ON_BY_DEFAULT: Record<string, string> = { ordersEnabled: 'true', codEnabled: 'false', taxInclusive: 'true' };

export default async function SettingsPage() {
  await requireAdmin();
  const s = await getSettings();
  const labels = Object.fromEntries(SETTING_FIELDS);
  const status: Record<string, Tab['status']> = {
    'Orders and payment': [{ label: 'Online payment', value: razorpayReady() ? (process.env.RAZORPAY_KEY_ID!.startsWith('rzp_test_') ? 'on, TEST keys (no real money)' : 'on, live keys') : 'off, no Razorpay keys in Vercel' }],
    Shipping: [{ label: 'Shiprocket login', value: shiprocketReady() ? 'saved' : 'missing in Vercel' }, { label: 'Tracking webhook address', value: `${siteUrl()}/api/shipping/webhook` }],
    WhatsApp: [{ label: 'Keys for sending', value: whatsappReady() ? 'saved' : 'missing in Vercel' }, { label: 'Keys for replies', value: supportKeys() ? 'saved' : 'missing in Vercel' },
      { label: 'Webhook address for Meta', value: `${siteUrl()}/api/whatsapp/webhook` }],
    'Email and marketing': [{ label: 'Emails (order and form notices go to ' + adminEmail() + ')', value: emailReady() ? 'on' : 'off, SMTP not set up' }],
  };
  const tabs: Tab[] = SETTING_TABS.map(([name, keys]) => ({
    name, status: status[name],
    fields: keys.map((key) => {
      const value = s[key] || ON_BY_DEFAULT[key] || (['codFee', 'codMaxOrder', 'shippingFee', 'freeShippingAt'].includes(key) ? '0' : '');
      const label = labels[key]!.replace(/ \(true or false[^)]*\)/, '');
      const options = SETTING_CHOICES[key];
      return isSwitch(key) ? { key, label, value, kind: 'switch' as const } : options ? { key, label, value, kind: 'select' as const, options } : { key, label, value, kind: LONG_TEXT.includes(key) ? 'textarea' as const : 'text' as const };
    }),
  }));
  return (
    <>
      <h1>Store settings</h1>
      <p>Turn features on or off and change store details. One Save button keeps every tab.</p>
      <SettingsTabs tabs={tabs} />
    </>
  );
}
