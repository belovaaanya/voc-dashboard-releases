


import { voc } from './metrics.js';
import { roundVoc } from './round.js';

export const IN_PLAN = 'in';
export const ABOVE_PLAN = 'above';
export const BELOW_PLAN = 'below';





 
function recordFor(plans, channel, segment, from, to, version) {
  return plans.find(
    (plan) => plan?.channel === channel && (plan.voc ?? null) === version && (plan.segment ?? null) === segment && plan.period_from <= from && to <= plan.period_to,
  ) ?? null;
}

 
export function planFor(plans, { channel, from, to, version = null } = {}) {
  if (!Array.isArray(plans) || !channel || !from || !to) return null;
  return recordFor(plans, channel, null, from, to, version);
}



export function planStatus(value, plan) {
  const shown = roundVoc(value);
  const min = roundVoc(plan?.min);
  const max = roundVoc(plan?.max);
  if (shown === null || min === null || max === null) return null;

  if (shown < min) return BELOW_PLAN;
  return shown > max ? ABOVE_PLAN : IN_PLAN;
}



export function planDays(ratings, plans, channel, { measure = voc, version = null } = {}) {
  const byDay = new Map();
  for (const rating of ratings) {
    const day = byDay.get(rating.appeal_date);
    if (day) day.push(rating);
    else byDay.set(rating.appeal_date, [rating]);
  }
  const days = { [BELOW_PLAN]: 0, [IN_PLAN]: 0, [ABOVE_PLAN]: 0, total: 0 };
  for (const [date, rows] of byDay) {
    const status = planStatus(measure(rows, { from: date, to: date }), planFor(plans, { channel, from: date, to: date, version }));
    if (!status) continue;
    days[status] += 1;
    days.total += 1;
  }
  return days;
}

export const GLOW_IN = 'in';
export const GLOW_ABOVE = 'above';
export const GLOW_ABOVE_STRONG = 'above-strong';
export const GLOW_BELOW = 'below';
export const GLOW_BELOW_STRONG = 'below-strong';



export function planGlow(value, plan) {
  const status = planStatus(value, plan);
  if (!status) return null;
  if (status === IN_PLAN) return GLOW_IN;
  const shown = roundVoc(value);
  const min = roundVoc(plan.min);
  const max = roundVoc(plan.max);
  const width = roundVoc(max - min);
  if (status === BELOW_PLAN) return width > 0 && roundVoc(min - shown) > width ? GLOW_BELOW_STRONG : GLOW_BELOW;
  return width > 0 && roundVoc(shown - max) > width ? GLOW_ABOVE_STRONG : GLOW_ABOVE;
}
