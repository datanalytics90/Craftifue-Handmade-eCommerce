'use client';
import { useEffect } from 'react';

/** Pointer depth and the fly-to-cart flourish. Does nothing for people who ask for less motion. */
export default function Motion() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let tilted: HTMLElement | null = null;
    let frame = 0;
    const level = () => { tilted?.style.removeProperty('--rx'); tilted?.style.removeProperty('--ry'); tilted = null; };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const target = e.target as Element;
        const el = target.closest<HTMLElement>('.card, .tile, .pick');
        if (el !== tilted) level();
        if (el) {
          const box = el.getBoundingClientRect();
          const x = (e.clientX - box.left) / box.width, y = (e.clientY - box.top) / box.height;
          el.style.setProperty('--rx', `${((0.5 - y) * 9).toFixed(2)}deg`);
          el.style.setProperty('--ry', `${((x - 0.5) * 9).toFixed(2)}deg`);
          el.style.setProperty('--mx', `${(x * 100).toFixed(0)}%`);
          el.style.setProperty('--my', `${(y * 100).toFixed(0)}%`);
          tilted = el;
        }
        const hero = target.closest<HTMLElement>('.hero');
        if (hero) {
          hero.style.setProperty('--px', (e.clientX / innerWidth - 0.5).toFixed(3));
          hero.style.setProperty('--py', (e.clientY / innerHeight - 0.5).toFixed(3));
        }
      });
    };

    const fly = (e: Event) => {
      const button = (e as CustomEvent<HTMLElement>).detail;
      const image = button?.closest('.card, .product, .pick')?.querySelector('img');
      const cart = document.querySelector<HTMLElement>('.header .icon-button');
      if (!image || !cart) return;
      const from = image.getBoundingClientRect(), to = cart.getBoundingClientRect();
      const ghost = document.createElement('img');
      ghost.src = image.currentSrc || image.src;
      ghost.alt = '';
      ghost.className = 'flying';
      Object.assign(ghost.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
      document.body.append(ghost);
      // The header may be scrolled away; the ghost then leaves towards the top of the screen.
      const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = Math.max(to.top, -40) + to.height / 2 - (from.top + from.height / 2);
      ghost.animate([
        { transform: 'translate(0, 0) scale(1) rotate(0)', opacity: 1 },
        { transform: `translate(${dx * 0.45}px, ${Math.min(dy * 0.8, -60)}px) scale(.45) rotate(-14deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${dx}px, ${dy}px) scale(.06) rotate(18deg)`, opacity: 0.2 },
      ], { duration: 850, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = () => {
        ghost.remove();
        cart.animate([{ scale: 1 }, { scale: 1.35 }, { scale: 0.92 }, { scale: 1 }], { duration: 450, easing: 'ease-out' });
      };
    };

    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointerleave', level);
    addEventListener('craftifue-added', fly);
    return () => { cancelAnimationFrame(frame); level(); removeEventListener('pointermove', move); removeEventListener('pointerleave', level); removeEventListener('craftifue-added', fly); };
  }, []);
  return null;
}
