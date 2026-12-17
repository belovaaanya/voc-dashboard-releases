 

import { element } from '../ui/dom.js';
import { icon } from '../ui/icons.js';



const DIRECTIONS = {
  up: { icon: 'trend-up', tone: 'positive', word: 'рост' },
  down: { icon: 'trend-down', tone: 'negative', word: 'падение' },
  flat: { icon: 'trend-flat', tone: 'neutral', word: 'без изменений' },
};

 
const unsigned = (text) => String(text).replace(/^[+\u2212-]/, '');

 
export const signTone = (value) => (value < 0 ? 'negative' : value > 0 ? 'positive' : 'neutral');

 
export function delta({ text, direction, caption, tone = DIRECTIONS[direction].tone, arrow = true, large = false, plain = false, triangle = false, arrowOnly = false, className }) {
  const node = element('span', ['delta', large && 'delta--lg', plain && 'delta--plain', `tone--${tone}`, className].filter(Boolean).join(' '));
  const signless = arrow && !plain;
  if (signless) node.append(element('span', 'visually-hidden', `${DIRECTIONS[direction].word} `));
  node.append(element('span', arrowOnly ? 'visually-hidden' : null, signless ? unsigned(text) : text));
  if (arrow) node.append(icon(DIRECTIONS[direction].icon, 'delta__arrow'));
  if (caption) node.append(element('span', 'visually-hidden', `, ${caption}`));
  return node;
}
