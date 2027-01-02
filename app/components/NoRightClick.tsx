'use client';
import { useEffect } from 'react';

/** Stops the right-click menu and dragging pictures out, but leaves form fields usable. It deters casual copying only. */
export default function NoRightClick() {
  useEffect(() => {
    const block = (e: Event) => { if (!(e.target as Element).closest?.('input, textarea, select, [contenteditable]')) e.preventDefault(); };
    const noDrag = (e: Event) => { if ((e.target as Element).tagName === 'IMG') e.preventDefault(); };
    document.addEventListener('contextmenu', block);
    document.addEventListener('dragstart', noDrag);
    return () => { document.removeEventListener('contextmenu', block); document.removeEventListener('dragstart', noDrag); };
  }, []);
  return null;
}
