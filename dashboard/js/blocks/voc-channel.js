


import { EMPTY } from '../shell/block.js';
import { emptyValue } from '../components/empty-value.js';
import { CHANNEL_DIMENSION, metricSegments } from '../core/dimensions.js';
import { appendAll, element } from '../ui/dom.js';
import { formatVoc } from '../core/format.js';
import { deltaOf, voc } from '../core/metrics.js';
import { VOC_21, missingWeighted } from '../core/voc-weighted.js';
import { planFor } from '../core/plan.js';
import { withFilter } from '../state/url-state.js';
import {
  badgeNode,
  countGroupNode,
  setPlanGlow,
  statusGlow,
  forecastNode,
  leadNode,
  metaRowNode,
  pairNode,
  planCaptionNode,
  sufficiencyNode,
} from './metric-card.js';

 
export function titleOf(state, dimensions, label) {
  const applied = dimensions.filter((dimension) => state.filters?.[dimension.key]?.length);
  const segment = state.filters?.segment ?? [];
  const singleSegment = applied.length === 1 && segment.length === 1;
  const named = [state.channel && [CHANNEL_DIMENSION, state.channel], singleSegment && ['segment', segment[0]]].filter(Boolean);
  const text = [
    state.channel ? `VOC ${state.channel}` : 'VOC канала',
    singleSegment && segment[0],
    applied.length && !singleSegment && 'срез по фильтрам',
  ].filter(Boolean).join(', ');
  const full = named.map(([key, code]) => label(key, code)).filter((name, index) => name !== named[index][1]);
  return { text, full: full.join(', ') };
}

 
function emptyPlanCaption() {
  const row = element('span', 'metric__meta metric__plan metric__caption--empty', '\u00a0');
  row.setAttribute('aria-hidden', 'true');
  return row;
}

const TILE_SEGMENTS = new Set(metricSegments());



export function channelView({ slice, previousSlice, state, select }) {
  const segment = state.filters?.segment ?? [];
  if (segment.length !== 1 || !TILE_SEGMENTS.has(segment[0])) return { rows: slice, previous: previousSlice, state };
  const filters = withFilter(state.filters, 'segment', []);
   
  return { ...select({ filters }), state: { channel: state.channel, filters } };
}

 
function changeNode(delta, missingPrevious) {
  if (!missingPrevious) return leadNode(delta, { large: true, strong: true });
  const dash = emptyValue(missingPrevious);
  dash.title = missingPrevious;
  dash.classList.add('metric__lead');
  return dash;
}

export function renderVocChannel(block, context) {
  const { period, reference, label, dimensions } = context;
  const { rows: slice, previous: previousSlice, state } = channelView(context);

  const title = titleOf(state, dimensions, label);
  const { weighted } = context;
  block.setTitle(weighted ? title.text.replace(/^VOC/, 'VOC 2.1') : title.text, title.full);
   
  block.setHead();
  setPlanGlow(block, null);
  if (slice.length === 0) {
    block.setState(EMPTY);
    return;
  }

  const measured = weighted?.(slice, period);
  const value = weighted ? measured.voc : voc(slice);
  if (value === null) {
    block.setState(EMPTY, missingWeighted(measured));
    return;
  }
  const before = weighted?.(previousSlice, context.previousPeriod);
  const previousValue = weighted ? before.voc : voc(previousSlice);
  const missingPrevious = weighted && previousSlice.length && previousValue === null ? `За прошлый период нет VOC 2.1. ${missingWeighted(before)}` : null;
  const delta = deltaOf(value, previousValue);
  const plan = planFor(reference?.plan, {
    channel: state.channel,
    from: period.from,
    to: period.to,
    version: weighted ? VOC_21 : null,
  });

  block.setHead({ note: badgeNode(value, plan) });
  setPlanGlow(block, statusGlow(value, plan, slice));

  

  const count = slice.length;
  const previousCount = previousSlice?.length;
  

  const forecast = forecastNode(count, previousCount, period, { focusable: true });
  const warning = sufficiencyNode(slice, { focusable: true });
  const caption = metaRowNode(countGroupNode(count, previousCount, period, { warning, unfinishedDelta: false }));
  const layout = element('div', 'metric metric--big');
  appendAll(layout, planCaptionNode(plan, { corner: true }) ?? emptyPlanCaption(), pairNode(formatVoc(value), changeNode(delta, missingPrevious), 'metric__value--big', { hint: forecast }), caption);
  block.setContent(layout);
}
