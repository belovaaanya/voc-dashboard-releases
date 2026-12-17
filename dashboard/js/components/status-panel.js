 

import { bindShortWords } from '../core/format.js';
import { element } from '../ui/dom.js';

 
export function stateText(kind, text) {
  return element('p', `state__${kind}`, bindShortWords(text));
}

const LOOKS = { quiet: 'state--quiet', text: 'state--text' };

 
export function statusPanel(className, { title, detail = null, action = null, extra = [], look = null }) {
  if (look && !LOOKS[look]) throw new Error(`Нет вида состояния «${look}»`);
  const panel = element('div', [className, LOOKS[look]].filter(Boolean).join(' '));
  panel.setAttribute('role', 'status');
  panel.append(stateText('title', title));
  if (detail) panel.append(stateText('detail', detail));
  if (action) {
    const button = element('button', action.className, action.text);
    button.type = 'button';
    button.addEventListener('click', action.onClick);
    panel.append(button);
  }
  panel.append(...extra);
  return panel;
}

 
export function emptyTableRow(columns, text, className) {
  const row = element('tr');
  const cell = element('td', className, text);
  cell.colSpan = columns;
  row.append(cell);
  return row;
}
