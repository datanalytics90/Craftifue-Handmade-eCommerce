import { WHATSAPP_ON } from '@/lib/features';
import { requireAdmin } from '@/lib/auth';
import { razorpayReady } from '@/lib/razorpay';
import { emailReady, siteUrl } from '@/lib/mail';
import { supportKeys } from '@/lib/whatsapp-support';
import { whatsappReady } from '@/lib/whatsapp';
import { shiprocketReady } from '@/lib/shiprocket';
import { adminEmail } from '@/lib/notify';
import { getSettings, SETTING_FIELDS } from '@/lib/settings';
import { saveSettings } from '../../actions';
import AdminForm from '../../AdminForm';

const ON_BY_DEFAULT: Record<string, string> = { ordersEnabled: 'true', codEnabled: 'false', taxInclusive: 'true' };

export default async function SettingsPage() {
  await requireAdmin();
  const s = await getSettings();
  return (
    <>
      <h1>Store settings</h1>
      <p>Online payment: <b>{razorpayReady() ? (process.env.RAZORPAY_KEY_ID!.startsWith('rzp_test_') ? 'on, TEST keys (no real money)' : 'on, live keys') : 'off, no Razorpay keys in Vercel'}</b>. Emails (orders and form notices to {adminEmail()}): <b>{emailReady() ? 'on' : 'off, SMTP not set up'}</b>.</p>
      {WHATSAPP_ON && <p>WhatsApp automatic replies: <b>{whatsappReady() && supportKeys() ? 'keys saved' : 'keys missing in Vercel'}</b>. Webhook address for Meta: <code>{siteUrl()}/api/whatsapp/webhook</code></p>}
      <p>Shiprocket: <b>{shiprocketReady() ? 'login saved' : 'login missing in Vercel'}</b>. Tracking webhook address: <code>{siteUrl()}/api/shipping/webhook</code></p>
      <AdminForm action={saveSettings} submit="Save settings">
        {SETTING_FIELDS.map(([key, label]) => (
          <label key={key}>{label}<input name={key} defaultValue={s[key] || ON_BY_DEFAULT[key] || (['codFee', 'codMaxOrder', 'shippingFee', 'freeShippingAt'].includes(key) ? '0' : '')} /></label>
        ))}
      </AdminForm>
    </>
  );
}
