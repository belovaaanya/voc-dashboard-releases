 

import { element, withOverflowTitle } from '../ui/dom.js';

 
export function tag(text, tone, { truncate = false } = {}) {
  const node = element('span', truncate ? `tag tag--truncate tone--${tone}` : `tag tone--${tone}`, text);
  return truncate ? withOverflowTitle(node) : node;
}
