


import { element } from '../ui/dom.js';

 
const EDGE = 1;

 
export function scrollEdges({ scrollLeft, scrollWidth, clientWidth }) {
  const hidden = scrollWidth - clientWidth;
  return { start: scrollLeft > EDGE, end: hidden - scrollLeft > EDGE };
}

const FADES = ['both', 'end', 'none'];

 
export function markEdges(track) {
  const { start, end } = scrollEdges(track);
  track.dataset.fadeStart = String(start);
  track.dataset.fadeEnd = String(end);
}



export function hScroll(content, { className, label, fade = 'both' } = {}) {
  if (!FADES.includes(fade)) throw new Error(`Нет вида затухания «${fade}»`);
  const track = element('div', ['h-scroll', 'scroll-area', fade !== 'both' && `h-scroll--fade-${fade}`, className].filter(Boolean).join(' '));
  if (label) {
    track.tabIndex = 0;
    track.setAttribute('role', 'region');
    track.setAttribute('aria-label', label);
  }
  track.append(content);
  const sync = () => markEdges(track);
  track.addEventListener('scroll', sync, { passive: true });
   
  if (typeof ResizeObserver === 'function') {
    let shown = false;
    const observer = new ResizeObserver(() => {
      if (track.isConnected) shown = true;
      else if (shown) return observer.disconnect();
      sync();
    });
    observer.observe(track);
    observer.observe(content);
  }
  globalThis.requestAnimationFrame?.(sync);
  return track;
}

 
export function rememberScroll(root, selector) {
  const left = root?.querySelector?.(selector)?.scrollLeft ?? 0;
  return () => {
    const track = root?.querySelector?.(selector) ?? null;
    if (track) track.scrollLeft = left;
    return track;
  };
}
