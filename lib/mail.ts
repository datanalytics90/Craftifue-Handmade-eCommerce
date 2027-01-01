export const emailReady = () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/** Sends through Resend. Does nothing until it is set up; a failure never breaks the caller. */
export async function sendMail(to: string, subject: string, text: string): Promise<void> {
  if (!emailReady()) return;
  try {
    const res = await fetch(process.env.EMAIL_API_URL || 'https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text }),
    });
    if (!res.ok) console.error('Email failed', res.status);
  } catch (e) {
    console.error('Email failed', e);
  }
}

/** Built from settings, never from the request, so a forged Host header cannot redirect a link. */
export function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '');
  if (process.env.VERCEL_ENV === 'production') return 'https://www.craftifue.store';
  const preview = process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
  return preview ? `https://${preview}` : 'http://localhost:3000';
}
