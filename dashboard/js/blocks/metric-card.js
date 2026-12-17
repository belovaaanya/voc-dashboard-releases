


import { badge } from '../components/badge.js';
import { delta } from '../components/delta.js';
import { valueDelta } from '../components/value-delta.js';
import { EMPTY_MARK, emptyValue } from '../components/empty-value.js';
import { sparkline } from '../components/sparkline.js';
import { hoverTooltip } from '../components/hover-tooltip.js';
import { statusDot } from '../components/status-dot.js';
import { element } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import {
  formatCount,
  formatDelta,
  formatDeltaCount,
  formatDeltaShare,
  formatDeltaShareFine,
  formatPeriodDative,
  formatVoc,
} from '../core/format.js';
import { ratingsForecast } from '../core/forecast.js';
import { clampToDomain } from '../core/segment-trend.js';
import { trendOf } from '../core/metrics.js';
import { ABOVE_PLAN, BELOW_PLAN, GLOW_ABOVE, GLOW_ABOVE_STRONG, GLOW_BELOW, GLOW_BELOW_STRONG, GLOW_IN, IN_PLAN, planGlow, planStatus } from '../core/plan.js';
import { roundCount, roundDelta, roundShare, roundShareFine } from '../core/round.js';
import { sampleSufficiency } from '../core/sufficiency.js';



export const DELTA_SHAPES = {
  voc: { round: roundDelta, format: formatDelta },
  count: { round: roundCount, format: formatDeltaCount },
  share: { round: roundShare, format: formatDeltaShare },
   
  shareFine: { round: roundShareFine, format: formatDeltaShareFine },
};

 
export const GROWTH = {
  good: { up: 'positive', down: 'negative', flat: 'neutral' },
  bad: { up: 'negative', down: 'positive', flat: 'neutral' },
  volume: { up: 'neutral', down: 'negative', flat: 'neutral' },
   
  unfinished: { up: 'faint', down: 'faint', flat: 'faint' },
};

 
const HEADER_VOLUME = { up: 'quiet', down: 'negative', flat: 'quiet' };
 
const UNFINISHED_VOLUME = GROWTH.unfinished;
const FORECAST_END = { month: 'к концу месяца', quarter: 'к концу квартала' };

 
const TREND_CAPTION = {
  up: 'рост к предыдущему периоду',
  down: 'падение к предыдущему периоду',
  flat: 'без изменений к предыдущему периоду',
};
const BASE_CAPTION = 'к предыдущему периоду';

 
const PLAN_BADGE = {
   
  [IN_PLAN]: { caption: 'В плане', tone: 'quiet' },
  [ABOVE_PLAN]: { caption: 'Выше плана', tone: 'positive' },
  [BELOW_PLAN]: { caption: 'Ниже плана', tone: 'negative' },
};

 
export function valueNode(text, modifier) {
  const empty = text === null || text === undefined || text === EMPTY_MARK;
  const node = element('span', modifier ? `metric__value ${modifier}` : 'metric__value', empty ? null : text);
  if (empty) node.append(emptyValue());
  return node;
}

 
export function deltaNode(value, { shape = DELTA_SHAPES.voc, growth = GROWTH.good, className, large, arrow = true, arrowOnly = false } = {}) {
  const shown = shape.round(value);
  const direction = trendOf(shown);
  if (!direction) return null;
  return delta({ text: shape.format(shown), direction, tone: growth[direction], caption: arrow ? BASE_CAPTION : TREND_CAPTION[direction], className, large, arrow, arrowOnly });
}



export function leadNode(value, { shape = DELTA_SHAPES.voc, growth = GROWTH.good, large = false, strong = false } = {}) {
  const className = strong ? 'metric__lead delta--strong' : 'metric__lead';
  const node = deltaNode(value, { shape, growth, className, large });
  if (node) return node;
  const empty = delta({ text: '\u00a0', direction: 'flat', large, className: `${className} metric__lead--empty` });
  empty.setAttribute('aria-hidden', 'true');
  return empty;
}



export function pairNode(valueText, lead, modifier, { wrap = false, hint = null } = {}) {
  let change = lead;
  if (hint && lead) {
     
    const empty = lead.classList?.contains('metric__lead--empty');
    change = element('span', 'metric__lead-row');
    change.append(...(empty ? [hint] : [lead, hint]));
  }
  return valueDelta(valueNode(valueText, modifier), change, { className: 'metric__pair', wrap });
}

 
const TREND_STEP = { month: 'по месяцам', quarter: 'по кварталам', week: 'по неделям' };



export function trendNode(values, steps, step, { direction = null, tone = null, domain = null, lastSufficient = true } = {}) {
  if (values.filter((value) => value !== null).length < 2) return null;
  const trend = element('span', 'metric__trend');
  const last = steps.length - 1;
   
   
  const thin = Boolean(steps[last]?.partial) && !lastSufficient;
  const note = (index) => [steps[index].partial && 'неполный', index === last && thin && 'мало оценок'].filter(Boolean).join(', ');
  const caption = `VOC ${TREND_STEP[step] ?? ''}: ${steps.map(({ label }, index) => `${label}${note(index) ? ` (${note(index)})` : ''} ${values[index] === null ? 'нет оценок' : formatVoc(values[index])}`).join(', ')}`;
  trend.title = caption;
  trend.setAttribute('role', 'img');
  trend.setAttribute('aria-label', caption);
  const end = (index) => index === 0 || index === last;
   
  const inner = (index) => values[index === 0 ? 1 : last - 1];
  const below = (index) => end(index) && values[index] !== null && inner(index) !== null && inner(index) > values[index];
  const plotted = clampToDomain(values, domain);
   
   
  const line = sparkline(plotted, {
    tone: tone ?? GROWTH.good[direction] ?? 'neutral', wide: true, fill: true, dots: 'sm',
    ...(domain ? { domain } : {}),
    label: (_value, index) => (end(index) ? formatVoc(values[index]) : null),
    ...(values.some((_value, index) => below(index)) ? { labelBelow: below } : {}),
    partial: steps.map(({ partial }) => Boolean(partial)),
    axis: steps.map(({ label }, index) => (end(index) ? label : '')),
  });
   
  if (thin) line.querySelector('.sparkline-labels__tick--end')?.append(icon('alert', 'metric__trend-warning'));
  trend.append(line);
  return trend;
}

 
export function metaRowNode(...parts) {
  const shown = parts.filter(Boolean);
  if (shown.length === 0) return null;
  const row = element('span', 'metric__caption');
  row.append(...shown);
  return row;
}

 
export function trendDotNode(value, { shape = DELTA_SHAPES.voc, growth = GROWTH.good, size } = {}) {
  const direction = trendOf(shape.round(value));
  return direction ? statusDot(growth[direction], size) : null;
}

 
export function badgeNode(value, plan) {
  const status = planStatus(value, plan);
  if (!status) return null;
  const glow = planGlow(value, plan);
   
   
  const node = badge(PLAN_BADGE[status].caption, PLAN_BADGE[status].tone, { strength: status === IN_PLAN ? null : PLAN_STRENGTH[glow], plan: true });
  const strong = STRONG_CAPTION[glow];
  if (strong) {
    node.setAttribute('aria-label', strong);
     
    hoverTooltip(node, [strong]);
  }
  return node;
}



export function hoverThrough(layer, target) {
  if (!target) return;
  let inside = false;
  const set = (next) => {
    if (next === inside) return;
    inside = next;
    target.dispatchEvent(new PointerEvent(next ? 'pointerenter' : 'pointerleave'));
  };
  layer.addEventListener('pointermove', (event) => {
    const box = target.getBoundingClientRect();
    set(event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom);
  });
  layer.addEventListener('pointerleave', () => set(false));
}



export function trendTone(ratings, { status = null, direction = null } = {}) {
  if (!sampleSufficiency(ratings).sufficient) return 'neutral';
  if (status === BELOW_PLAN) return 'negative';
  if (status === ABOVE_PLAN) return 'positive';
   
  return GROWTH.good[direction] ?? 'neutral';
}



export function statusGlow(value, plan, ratings) {
  return sampleSufficiency(ratings).sufficient ? planGlow(value, plan) : null;
}



export function setPlanGlow(block, glow, status = null) {
  const card = block.element;
  if (!card?.dataset) return;
  if (glow) card.dataset.planGlow = glow;
  else delete card.dataset.planGlow;
  if (status) card.dataset.planStatus = status;
  else delete card.dataset.planStatus;
}



const PLAN_STRENGTH = {
  [GLOW_IN]: 0.45,
  [GLOW_ABOVE]: 0.75,
  [GLOW_ABOVE_STRONG]: 1,
  [GLOW_BELOW]: 0.75,
  [GLOW_BELOW_STRONG]: 1,
};

 
const STRONG_CAPTION = {
  [GLOW_BELOW_STRONG]: 'Сильно ниже плана',
  [GLOW_ABOVE_STRONG]: 'Сильно выше плана',
};

 
export function planDotNode(value, plan) {
  const status = planStatus(value, plan);
  if (!status) return null;
  const caption = STRONG_CAPTION[planGlow(value, plan)] ?? PLAN_BADGE[status].caption;
   
  const dot = statusDot(status === IN_PLAN ? 'quiet' : PLAN_BADGE[status].tone);
  dot.title = caption;
  dot.removeAttribute('aria-hidden');
  dot.setAttribute('role', 'img');
  dot.setAttribute('aria-label', caption);
  return dot;
}

 
export function planToneValue(pair, value, plan) {
  const status = planStatus(value, plan);
  const number = pair.querySelector('.metric__value');
  if (!status || !number) return pair;
  number.classList.add(status === BELOW_PLAN ? 'metric__value--plan-below' : 'metric__value--plan-met');
  number.title = PLAN_BADGE[status].caption;
  number.append(element('span', 'visually-hidden', ` — ${PLAN_BADGE[status].caption.toLowerCase()}`));
  return pair;
}

 
export function planCaptionNode(plan, { corner = false } = {}) {
  if (!plan) return null;
  return element('span', corner ? 'metric__meta metric__plan' : 'metric__meta', `План: ${formatVoc(plan.min)}–${formatVoc(plan.max)}`);
}

export function countNode(count) {
  return element('span', 'metric__meta', `${formatCount(count)} ${pluralRatings(count)}`);
}



export function countDeltaNode(count, previousCount, forecast = null, { arrow = true } = {}) {
  if (!previousCount) return null;
  return deltaNode(count - previousCount, { shape: DELTA_SHAPES.count, growth: forecast ? UNFINISHED_VOLUME : HEADER_VOLUME, className: 'metric__count-delta', arrow });
}



export function countGroupNode(count, previousCount, period = null, { warning = null, unfinishedDelta = true } = {}) {
  const forecast = ratingsForecast(count, period, previousCount);
  const change = forecast && !unfinishedDelta ? null : countDeltaNode(count, previousCount, forecast);
  const pair = valueDelta(countNode(count), change, { className: 'metric__count' });
  if (warning) pair.firstElementChild.after(warning);
  return pair;
}



export function forecastLines(count, previousCount, period) {
  const forecast = ratingsForecast(count, period, previousCount);
  if (!forecast) return null;
  const total = roundCount(forecast.forecast);
  const change = forecast.change === null ? '' : ` (${formatDeltaCount(roundCount(forecast.change))} к ${formatPeriodDative(forecast.previous.from, forecast.unit)})`;
  return [`Если темп сохранится, ${FORECAST_END[forecast.unit]}`, `будет ≈${formatCount(total)} ${pluralRatings(total)}${change}`];
}

 
export function forecastText(count, previousCount, period) {
  return forecastLines(count, previousCount, period)?.join(' ') ?? null;
}



export function forecastNode(count, previousCount, period, { focusable = false } = {}) {
  const lines = forecastLines(count, previousCount, period);
  if (!lines) return null;
   
  const hint = element('span', 'metric__forecast');
  hint.append(icon('help', 'metric__forecast-icon'));
  hint.dataset.forecast = lines.join(' ');
  hint.setAttribute('role', 'img');
  hint.setAttribute('aria-label', 'Период не закончен');
  if (focusable) hint.setAttribute('tabindex', '0');
  hoverTooltip(hint, ['Период не закончен', ...lines]);
  return hint;
}



export function sufficiencyNode(ratings, { focusable = false } = {}) {
  const sample = sampleSufficiency(ratings);
  if (sample.n === 0 || sample.sufficient) return null;

  const threshold = `Меньше ${formatCount(sample.minimumRatings)} оценок за период`;
  const warning = element('span', 'metric__warning');
  warning.dataset.threshold = threshold;
  warning.setAttribute('role', 'img');
  warning.setAttribute('aria-label', 'Мало оценок');
  if (focusable) warning.setAttribute('tabindex', '0');
  warning.append(icon('alert', 'metric__warning-icon'));
  hoverTooltip(warning, ['Мало оценок', threshold]);
  return warning;
}

 
function pluralRatings(count) {
  const tail = Math.abs(count) % 100;
  if (tail >= 11 && tail <= 14) return 'оценок';
  switch (tail % 10) {
    case 1:
      return 'оценка';
    case 2:
    case 3:
    case 4:
      return 'оценки';
    default:
      return 'оценок';
  }
}
