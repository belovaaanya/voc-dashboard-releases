


const REDUCED = '(prefers-reduced-motion: reduce)';

export function motionAllowed() {
  return typeof matchMedia === 'function' && !matchMedia(REDUCED).matches;
}

 
function timing(duration) {
  const tokens = getComputedStyle(document.documentElement);
  return { duration: milliseconds(tokens.getPropertyValue(duration)), easing: tokens.getPropertyValue('--ease-standard').trim() || 'ease-out' };
}

 
export function milliseconds(value) {
  const number = parseFloat(value);
  if (!Number.isFinite(number)) return 0;
  return /\ds$/i.test(value.trim()) ? number * 1000 : number;
}

 
export function selectionOffsets(from, to) {
  return { left: from.left - to.left, right: to.right - from.right };
}

 
export function slideSelection(fromRect, tab) {
  if (!fromRect || !tab?.animate || !motionAllowed()) return;
  const { left, right } = selectionOffsets(fromRect, tab.getBoundingClientRect());
  if (Math.abs(left) < 1 && Math.abs(right) < 1) return;
  tab.animate(
    [{ left: `${left}px`, right: `${right}px` }, { left: '0px', right: '0px' }],
    { ...timing('--motion-base'), pseudoElement: '::before' },
  );
}
