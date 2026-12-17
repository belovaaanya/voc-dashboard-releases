


import { element } from '../ui/dom.js';



export function valueDelta(value, change, { className, wrap = false } = {}) {
  const pair = element('span', ['value-delta', wrap && 'value-delta--wrap', className].filter(Boolean).join(' '));
  pair.append(typeof value === 'string' ? element('span', 'value-delta__value', value) : value);
  if (change) {
    change.classList?.add('value-delta__delta');
    pair.append(change);
  }
  return pair;
}
