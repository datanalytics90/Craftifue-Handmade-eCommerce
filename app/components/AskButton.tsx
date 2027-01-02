'use client';
export default function AskButton({ name }: { name: string }) {
  return <button type="button" className="link" onClick={() => dispatchEvent(new CustomEvent('craftifue-ask', { detail: name }))}>Ask a question about this</button>;
}
