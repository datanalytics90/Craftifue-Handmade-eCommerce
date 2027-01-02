// SMS codes through Twilio Verify, which creates, expires and checks the codes itself.
const base = () => process.env.TWILIO_API_URL || 'https://verify.twilio.com';
// The second names are how the keys were saved on the server.
const sid = () => process.env.TWILIO_ACCOUNT_SID || process.env.Twillo_SID || '';
const secret = () => process.env.TWILIO_AUTH_TOKEN || process.env.Twillo_Client_Secret || '';

export const smsReady = () => !!(sid() && secret());

/** +91 and ten digits, or nothing. Only Indian mobiles are texted, which also limits abuse of paid messages. */
export function indianMobile(value: string): string {
  const digits = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(value.replace(/[\s-]/g, ''))?.[1];
  return digits ? `+91${digits}` : '';
}

async function call(path: string, body?: Record<string, string>) {
  try {
    const res = await fetch(`${base()}/v2${path}`, {
      method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(10_000), body: body && new URLSearchParams(body),
      headers: { authorization: `Basic ${Buffer.from(`${sid()}:${secret()}`).toString('base64')}` },
    });
    const data = await res.json().catch(() => ({}));
    // The status and Twilio's error number only, never the phone number.
    if (!res.ok) console.error('Twilio', res.status, data.code);
    return res.ok ? data : null;
  } catch (e) {
    console.error('Twilio', (e as Error).message);
    return null;
  }
}

let found = '';
/** The Verify service from Settings, else the account's "Craftifue" service, created the first time. */
async function service(configured: string): Promise<string> {
  const given = configured || process.env.TWILIO_VERIFY_SID || '';
  if (/^VA[0-9a-f]{32}$/i.test(given)) return given;
  if (found) return found;
  const list = await call('/Services?PageSize=100');
  if (!list) return '';
  const mine = list.services?.find((s: { friendly_name: string }) => s.friendly_name === 'Craftifue') ?? (await call('/Services', { FriendlyName: 'Craftifue' }));
  return (found = mine?.sid ?? '');
}

export async function sendSms(mobile: string, configured = ''): Promise<boolean> {
  const id = await service(configured);
  return !!id && !!(await call(`/Services/${id}/Verifications`, { To: mobile, Channel: 'sms' }));
}

export async function checkSms(mobile: string, code: string, configured = ''): Promise<boolean> {
  const id = await service(configured);
  return !!id && (await call(`/Services/${id}/VerificationCheck`, { To: mobile, Code: code }))?.status === 'approved';
}
