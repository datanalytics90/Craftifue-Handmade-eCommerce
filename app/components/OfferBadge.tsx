'use client';
import type { Offer } from '@/lib/offers';

export default function OfferBadge({ offer }: { offer?: Offer }) {
  // A cached page can outlive the offer, so the end time is checked in the browser too.
  if (!offer || (offer.ends && Date.parse(offer.ends) <= Date.now())) return null;
  return <span className="offer-badge" suppressHydrationWarning>{offer.label}</span>;
}
