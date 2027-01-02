'use client';
/** Anonymous visit events for the owner's analytics. The id is random and holds nothing personal. */
const memory = new Map<string, string>();

export function sessionId(): string {
  try {
    let id = localStorage.getItem('craftifue-sid');
    if (!id) localStorage.setItem('craftifue-sid', (id = crypto.randomUUID()));
    return id;
  } catch {
    if (!memory.has('sid')) memory.set('sid', crypto.randomUUID());
    return memory.get('sid')!;
  }
}

export function track(type: string, slug = '', value = '') {
  void fetch('/api/event', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type, slug, value, session: sessionId() }) }).catch(() => {});
}
