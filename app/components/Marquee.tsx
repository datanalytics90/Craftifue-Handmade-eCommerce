const words = ['Mandala art kits', 'Hand-painted diyas', 'Resin and colours', 'MDF bases', 'Name plates', 'Made to order'];

/** A decorative running strip; the same links are in the menu, so screen readers skip it. */
export default function Marquee() {
  return (
    <div className="marquee" aria-hidden="true">
      <div>{[...words, ...words].map((w, i) => <span key={i}>{w}</span>)}</div>
    </div>
  );
}
