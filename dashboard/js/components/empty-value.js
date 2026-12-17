


import { element } from '../ui/dom.js';

export const EMPTY_MARK = '—';

export function emptyValue(label = 'нет данных') {
  const mark = element('span', 'value-empty', EMPTY_MARK);
  mark.setAttribute('aria-label', label);
  mark.setAttribute('role', 'img');
  return mark;
}
