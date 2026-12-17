 

import { SCALE_OPTIONS } from '../core/timeseries.js';
import { segmented } from './segmented.js';

export function scaleTabs({ label, options = SCALE_OPTIONS, selected, onSelect }) {
  return segmented({ label, options, selected, onSelect });
}

 
export function periodScaleMemory() {
  let chosen = null;
  return {
    scaleFor: (period, automatic) => (chosen?.from === period.from && chosen?.to === period.to ? chosen.scale : automatic),
    choose: (scale, period) => { chosen = { scale, from: period.from, to: period.to }; },
  };
}
