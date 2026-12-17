 

import { element } from '../ui/dom.js';

 
export function statusDot(tone, size = 'card') {
  const dot = element('span', `status-dot status-dot--${size} tone--${tone}`);
  dot.setAttribute('aria-hidden', 'true');
  return dot;
}
