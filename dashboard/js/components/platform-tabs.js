 

import { platformOptions } from '../core/dimensions.js';
import { segmented } from './segmented.js';

const ALL = 'all';

 
export function platformTabs({ dimensions, filters, onChange, size }) {
  const platforms = platformOptions(dimensions);
  if (!platforms.length) return null;
  const dimension = dimensions.find(({ key }) => key === 'os');
  const chosen = filters?.os ?? [];
  return segmented({
    label: dimension.title,
    options: [{ value: ALL, label: 'Все' }, ...platforms.map((name) => ({ value: name, label: name }))],
     
    selected: !chosen.length ? ALL : chosen.length === 1 ? chosen[0] : null,
    onSelect: (value) => onChange(value === ALL ? [] : [value]),
    size,
  });
}
