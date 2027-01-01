/** Plain text with "## heading" lines. Rendered as text, never as HTML. */
export default function Prose({ body }: { body: string }) {
  return <>{body.split(/\n{2,}/).map((block, i) => block.startsWith('## ') ? <h2 key={i}>{block.slice(3)}</h2> : <p key={i} style={{ whiteSpace: 'pre-line' }}>{block}</p>)}</>;
}
