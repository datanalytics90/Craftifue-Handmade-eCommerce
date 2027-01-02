import { describe, it, expect, vi, afterEach } from 'vitest';
import { runInNewContext } from 'node:vm';
import { gaSnippet, isGaId } from '../lib/analytics';
import { breadcrumbs, clip, collectionPath, describe as summary, jsonLd, verificationCode } from '../lib/seo';
import { adminEmail, notifyAdmin } from '../lib/notify';

const { send } = vi.hoisted(() => ({ send: vi.fn().mockResolvedValue({}) }));
vi.mock('nodemailer', () => ({ default: { createTransport: () => ({ sendMail: send }) } }));

function browser(start: string) {
  const location = new URL(start);
  const history = { pushState: (_s: unknown, _t: string, u: string) => { location.href = new URL(u, location.href).href; }, replaceState: () => {} };
  const window: Record<string, any> = { location, history, URL, addEventListener: () => {}, document: { createElement: () => ({}), head: { appendChild: () => {} } } };
  // As in a browser, window is the global object.
  window.window = window;
  runInNewContext(gaSnippet('G-TEST1234'), window);
  return { window, history, off: () => window['ga-disable-G-TEST1234'] };
}

describe('google analytics', () => {
  it('accepts only a GA4 measurement ID', () => {
    expect(isGaId('G-AB12CD34EF')).toBe(true);
    expect(isGaId("G-1234');alert(1)//")).toBe(false);
    expect(isGaId('UA-123')).toBe(false);
  });
  it('sends nothing from pages whose address holds a token', () => {
    const b = browser('https://www.craftifue.store/shop');
    expect(b.off()).toBe(false);
    b.history.pushState(null, '', '/order/secret-token');
    expect(b.off()).toBe(true);
    b.history.pushState(null, '', '/shop');
    expect(b.off()).toBe(false);
    expect(JSON.stringify((b.window.dataLayer as unknown[]).map((a) => Array.from(a as ArrayLike<unknown>)))).not.toContain('secret-token');
    expect(browser('https://www.craftifue.store/reset-password?token=x').off()).toBe(true);
  });
});

describe('seo helpers', () => {
  it('cannot be broken out of by catalogue text', () => expect(jsonLd({ name: '</script><b>' })).not.toContain('</script>'));
  it('cuts long descriptions at a word', () => {
    expect(clip('short')).toBe('short');
    expect(clip('word '.repeat(60)).length).toBeLessThanOrEqual(156);
  });
});

describe('search results', () => {
  it('pads only short descriptions', () => {
    expect(summary('Painted set')).toBe('Painted set. Shop handmade pieces and DIY craft supplies at Craftifue.');
    expect(summary('x'.repeat(100))).toBe('x'.repeat(100));
  });
  it('points twin collections at one page', () => {
    expect(collectionPath('diy-kits')).toBe('/diy-kits');
    expect(collectionPath('festive')).toBe('/collections/festive');
  });
  it('numbers the breadcrumb trail', () => {
    expect(breadcrumbs('https://x.test', [['Shop', '/shop'], ['Tray']]).itemListElement).toMatchObject([{ position: 1, item: 'https://x.test/' }, { position: 2, item: 'https://x.test/shop' }, { position: 3, name: 'Tray' }]);
  });
  it('takes the code out of a pasted verification tag', () => {
    expect(verificationCode('<meta name="google-site-verification" content="abc_123" />')).toBe('abc_123');
    expect(verificationCode(' abc_123 ')).toBe('abc_123');
  });
});

describe('form notices', () => {
  afterEach(() => { vi.unstubAllEnvs(); send.mockClear(); });
  it('emails the store address with the sender as reply-to and a one-line subject', async () => {
    vi.stubEnv('SMTP_USER', 'admin@craftifue.store'); vi.stubEnv('SMTP_PASS', 'test');
    await notifyAdmin('Contact from A\nBcc: x@y.z', [['Name', 'A'], ['Phone', '']], 'a@example.com');
    expect(adminEmail()).toBe('admin@craftifue.store');
    expect(send.mock.calls[0][0]).toMatchObject({ from: 'admin@craftifue.store', to: 'admin@craftifue.store', replyTo: 'a@example.com', subject: 'Contact from A Bcc: x@y.z', text: 'Name: A' });
  });
  it('sends nothing until the mailbox is set up', async () => {
    await notifyAdmin('Hello', [['Name', 'A']]);
    expect(send).not.toHaveBeenCalled();
  });
});
