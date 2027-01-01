'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

const TARGETS = '.section > h2, .section > h1, .benefits li, .card, .tile, .intro-tiles img, .intro-feature, .custom-media > *, .custom-copy, .info-block';

/** Fades content in as it scrolls into view. Without JavaScript or with reduced motion, nothing is hidden. */
export default function Reveal() {
  const path = usePathname();
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    }, { rootMargin: '0px 0px -6% 0px' });
    const watch = () => document.querySelectorAll<HTMLElement>(TARGETS).forEach((el) => {
      // Only hide what is still below the fold, so nothing already on screen flickers.
      if (el.classList.contains('reveal') || el.getBoundingClientRect().top < innerHeight) return;
      el.style.transitionDelay = `${(Array.from(el.parentElement!.children).indexOf(el) % 4) * 70}ms`;
      el.classList.add('reveal');
      io.observe(el);
    });
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [path]);
  return null;
}
