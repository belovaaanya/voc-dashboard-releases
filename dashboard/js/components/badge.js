 

import { element } from '../ui/dom.js';



export function badge(text, tone, { strength = null, fit = false, plan = false } = {}) {
  const node = element('span', `badge tone-pill tone--${tone}${strength === null ? '' : ' badge--heat'}${fit ? ' badge--fit' : ''}${plan ? ' badge--plan' : ''}`, text);
  if (strength !== null) node.style.setProperty('--badge-strength', `${Math.round(strength * 100)}%`);
  return node;
}
