import nodemailer from 'nodemailer';

export const emailReady = () => !!(process.env.SMTP_USER && process.env.SMTP_PASS);

/** Sends over SMTP (Zoho India by default). Does nothing until it is set up; a failure never breaks the caller. True when the server took the message. */
export async function sendMail(to: string, subject: string, text: string, replyTo?: string): Promise<boolean> {
  if (!emailReady()) return false;
  const port = Number(process.env.SMTP_PORT) || 465;
  try {
    await nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.zoho.in',
      port,
      secure: port === 465,
      // On other ports the password is only sent after STARTTLS.
      requireTLS: port !== 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: 10_000,
      socketTimeout: 20_000,
    }).sendMail({ from: process.env.EMAIL_FROM || process.env.SMTP_USER, to, replyTo, subject, text });
    return true;
  } catch (e) {
    console.error('Email failed', (e as { code?: string }).code, (e as Error).message);
    return false;
  }
}

/** Built from settings, never from the request, so a forged Host header cannot redirect a link. */
export function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '');
  if (process.env.VERCEL_ENV === 'production') return 'https://www.craftifue.store';
  const preview = process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
  return preview ? `https://${preview}` : 'http://localhost:3000';
}
