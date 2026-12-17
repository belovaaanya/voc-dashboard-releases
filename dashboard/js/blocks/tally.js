


import { EMPTY } from '../shell/block.js';
import { element } from '../ui/dom.js';
import { formatShare } from '../core/format.js';
import { deltaOf, summarize } from '../core/metrics.js';
import { DELTA_SHAPES, GROWTH, leadNode, pairNode } from './metric-card.js';

const TALLIES = {
  shareLow: { read: (summary) => summary.shareLow, format: formatShare, shape: DELTA_SHAPES.share, growth: GROWTH.bad },
};

 
export function tally(key) {
  return (block, context) => render(block, context, TALLIES[key]);
}

function render(block, context, spec) {
  const { slice, previousSlice } = context;

  block.setHead();
  if (slice.length === 0) {
    block.setState(EMPTY);
    return;
  }

  const value = spec.read(summarize(slice));
   
  const delta = previousSlice.length === 0 ? null : deltaOf(value, spec.read(summarize(previousSlice)));

  const layout = element('div', 'metric metric--tally');
  layout.append(pairNode(spec.format(value), leadNode(delta, { shape: spec.shape, growth: spec.growth }), undefined, { wrap: true }));

  block.setContent(layout);
}
