 

import { element } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { hoverTooltip } from './hover-tooltip.js';



export function ruleHint(title, phrases) {
  const hint = element('span', 'rule-hint');
  hint.append(icon('info', 'rule-hint__icon'));
  hint.setAttribute('role', 'img');
  hint.setAttribute('aria-label', [title, ...phrases.map((phrase) => phrase.join(' '))].join('. '));
  hint.setAttribute('tabindex', '0');
  hoverTooltip(hint, [title, ...phrases.flat()]);
  return hint;
}
