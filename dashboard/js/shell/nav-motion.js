


import { milliseconds, motionAllowed } from '../ui/motion.js';

export const NAV_MOTION = 'navMotion';
 
export const NAV_MOTION_START = 'navmotionstart';
export const NAV_MOTION_END = 'navmotionend';
let running = null;

function tokens() {
  const style = getComputedStyle(document.documentElement);
  const px = (name) => parseFloat(style.getPropertyValue(name)) || 0;
  return {
    expanded: px('--nav-width'),
    collapsed: px('--nav-width-collapsed'),
    duration: milliseconds(style.getPropertyValue('--motion-base')),
    easing: style.getPropertyValue('--ease-standard').trim() || 'ease-out',
  };
}

function finish() {
  if (!running) return;
  const { animations } = running;
  running = null;
  delete document.documentElement.dataset[NAV_MOTION];
  for (const animation of animations) animation.cancel();
  globalThis.dispatchEvent?.(new Event(NAV_MOTION_END));
}

 
export function animateNav(nav, workspace, apply) {
  const from = nav?.getBoundingClientRect?.().width;
  finish();
  apply();
  if (!motionAllowed() || !nav?.animate || !workspace?.animate || !from) return;
  const { expanded, collapsed, duration, easing } = tokens();
  const to = document.documentElement.dataset.nav === 'collapsed' ? collapsed : expanded;
  if (!duration || Math.abs(to - from) < 1) return;
  document.documentElement.dataset[NAV_MOTION] = '';
  const timing = { duration, easing, fill: 'forwards' };
  const animations = [
    nav.animate([{ width: `${from}px` }, { width: `${to}px` }], timing),
    workspace.animate([{ transform: `translateX(${from - collapsed}px)` }, { transform: `translateX(${to - collapsed}px)` }], timing),
  ];
  const current = { animations };
  running = current;
  globalThis.dispatchEvent?.(new Event(NAV_MOTION_START));
  animations[0].finished.then(() => running === current && finish(), () => {});
}
