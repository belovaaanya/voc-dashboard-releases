 

import { element } from '../ui/dom.js';

const SHAPES = ['dot', 'ring', 'diamond', 'up', 'down', 'line', 'zones', 'dash', 'band', 'bar'];

 
export function legendMarker(tone, shape = 'dot', { large = false } = {}) {
  if (!SHAPES.includes(shape)) throw new Error(`Нет формы легенды «${shape}»`);
  const marker = element('span', large ? 'legend-item__marker legend-item__marker--large' : 'legend-item__marker');
  marker.setAttribute('aria-hidden', 'true');
  marker.append(element('span', [`legend-item__${shape}`, tone && `tone--${tone}`].filter(Boolean).join(' ')));
  return marker;
}

 
export function legendItem(label, tone, shape = 'dot') {
  const item = element('span', 'legend-item');
  item.setAttribute('role', 'listitem');
  item.append(legendMarker(tone, shape), element('span', null, label));
  return item;
}

 
export function legendList(items, className, { stacked = false } = {}) {
  const list = element('div', ['legend-list', stacked && 'legend-list--stacked', className].filter(Boolean).join(' '));
  list.setAttribute('role', 'list');
  list.append(...items);
  return list;
}
