'use client';
import { ecommerce, gaEvent } from '@/lib/ga';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { addLine } from '@/lib/cart';
import type { Product } from '@/lib/filter';
import { formatINR } from '@/lib/money';
import { productPhoto } from '@/lib/photos';
import { sessionId, track } from '@/lib/track';
import { useCatalog } from './Catalog';
import { CompareButton } from './Extras';
import { useCart } from './useCart';
import { useVoice } from './useVoice';

type Message = { role: 'user' | 'assistant'; text: string; picks?: { slug: string; why: string }[]; links?: { href: string; label: string }[]; handover?: boolean };
const IDEAS = ['Gift under ₹500', 'Beginner mandala kit', 'Something for home décor'];

async function shrink(file: File): Promise<string> {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8).split(',')[1]!;
}

export default function Assistant() {
  const [on, setOn] = useState({ assistant: false, photo: false, whatsapp: '', greeting: '' });
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [about, setAbout] = useState('');
  const log = useRef<HTMLDivElement>(null);
  const all = useCatalog();
  const { update } = useCart();
  const path = usePathname();
  // `send` changes every render, so the voice callback reaches it through a ref.
  const latest = useRef<(q: string) => void>(() => {});
  const voice = useVoice(setText, (said) => latest.current(said));

  useEffect(() => {
    fetch('/api/assistant').then((r) => r.json()).then(setOn).catch(() => {});
    const ask = (e: Event) => { setAbout((e as CustomEvent<string>).detail); setOpen(true); };
    addEventListener('craftifue-ask', ask);
    return () => removeEventListener('craftifue-ask', ask);
  }, []);
  useEffect(() => { if (open) track('ai_open'); else voice.cancel(); }, [open]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [messages, busy]);
  if (!on.assistant || path === '/checkout') return null;

  async function send(question: string, photo?: string) {
    if (busy || (!question.trim() && !photo)) return;
    const shown: Message = { role: 'user', text: question.trim() || 'Photo search' };
    const history = [...messages, shown];
    setMessages(history);
    setText('');
    setBusy(true);
    // The product a shopper is asking about travels with the first question only.
    const turns = history.map((m, i) => ({ role: m.role, text: about && i === history.length - 1 ? `About "${about}": ${m.text}` : m.text }));
    setAbout('');
    const reply = await fetch('/api/assistant', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ session: sessionId(), turns, photo }) })
      .then((r) => r.json()).catch(() => ({ error: 'Connection lost. Try again.' }));
    setMessages([...history, { role: 'assistant', text: reply.error ?? reply.answer, picks: reply.picks, links: reply.links, handover: !!reply.error || reply.handover }]);
    setBusy(false);
  }

  latest.current = (said) => void send(said);

  const help = on.whatsapp.replace(/\D/g, '');
  return (
    <div className="assistant">
      {open && (
        <section className="assistant-panel" aria-label="Shopping assistant">
          <header><b>Ask Craftifue</b><button type="button" onClick={() => setOpen(false)} aria-label="Close assistant">×</button></header>
          <div className="assistant-log" ref={log} aria-live="polite">
            <p className="bubble">{on.greeting || 'Tell me what you need, your budget or who it is for. I can also check your order.'}</p>
            {!messages.length && !about && <div className="chips">{IDEAS.map((i) => <button key={i} type="button" onClick={() => send(i)}>{i}</button>)}</div>}
            {messages.map((m, i) => (
              <div key={i} className={m.role === 'user' ? 'mine' : ''}>
                <p className="bubble">{m.text}</p>
                {m.picks?.map((pick) => {
                  const p = all.find((x: Product) => x.slug === pick.slug);
                  return p && (
                    <article key={p.slug} className="pick">
                      <img src={productPhoto(p)} alt="" />
                      <div>
                        <Link href={`/product/${p.slug}`} onClick={() => { track('ai_click', p.slug); setOpen(false); }}>{p.name}</Link>
                        <span>{formatINR(p.price)}, {p.stock === 0 ? 'sold out' : 'in stock'}</span>
                        <small>{pick.why}</small>
                        <span className="pick-actions">
                          {p.custom?.required || (p.variants?.length ?? 0) > 1 ? <Link className="link" href={`/product/${p.slug}`} onClick={() => setOpen(false)}>Choose options</Link>
                            : <button type="button" className="link" onClick={(e) => { update((c) => addLine(c, p.slug, 1)); track('add_to_cart', p.slug, 'assistant'); void gaEvent('add_to_cart', ecommerce([{ ...p, quantity: 1 }])); dispatchEvent(new CustomEvent('craftifue-added', { detail: e.currentTarget })); }}>Add to cart</button>}
                          <CompareButton slug={p.slug} />
                        </span>
                      </div>
                    </article>
                  );
                })}
                {m.links?.map((l) => <Link key={l.href} className="pill pill-ink small order-link" href={l.href} onClick={() => setOpen(false)}>{l.label}</Link>)}
                {m.handover && <p className="handover">{help && <a className="pill pill-ink small" href={`https://wa.me/${help}`} target="_blank" rel="noreferrer">WhatsApp us</a>}<Link className="pill small" href="/contact" onClick={() => setOpen(false)}>Contact our team</Link></p>}
              </div>
            ))}
            {busy && <p className="bubble typing" role="status" aria-label="Looking it up"><i /><i /><i /></p>}
          </div>
          {about && <p className="about">Asking about {about}. <button type="button" className="link" onClick={() => setAbout('')}>Remove</button></p>}
          <form onSubmit={(e) => { e.preventDefault(); void send(text); }}>
            {on.photo && <label className="photo-button" title="Search with a photo">📷<span className="sr">Search with a photo</span>
              <input type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) await send(text, await shrink(f).catch(() => undefined)); }} /></label>}
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder={voice.listening ? 'Listening…' : 'Gift for a friend under ₹800'} aria-label="Your question" />
            {voice.supported && <button type="button" className="mic-button" aria-pressed={voice.listening} aria-label={voice.listening ? 'Stop listening' : 'Use your voice'} onClick={voice.toggle} disabled={busy}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg></button>}
            <button className="pill pill-ink small" disabled={busy}>Send</button>
          </form>
          {voice.problem && <p className="about" role="alert">{voice.problem}</p>}
          <p className="privacy">Questions are saved so we can improve answers. Do not share personal details beyond what order tracking asks for.{voice.supported && ' Voice is turned into text by your browser’s speech service.'}</p>
        </section>
      )}
      <button type="button" className="assistant-toggle" aria-expanded={open} aria-label={open ? 'Close chat' : 'Chat with us'} title={open ? 'Close chat' : 'Chat with us'} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{open ? <path d="M6 6l12 12M18 6L6 18" /> : <><path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.4A8.4 8.4 0 1 1 21 11.5z" /><path d="M8.5 11.5h.01M12.5 11.5h.01M16.5 11.5h.01" /></>}</svg>
      </button>
    </div>
  );
}
