


import { openingScale, SCALE_OPTIONS } from '../core/timeseries.js';

export const STEPS = SCALE_OPTIONS.map(({ value }) => value);
const STEP_PHRASE = { day: 'по дням', week: 'по неделям', month: 'по месяцам', quarter: 'по кварталам' };

export const isStep = (value) => STEPS.includes(value);



export function stepOptions(analyst) {
  return analyst ? SCALE_OPTIONS : SCALE_OPTIONS.filter(({ value }) => value !== 'quarter');
}

 
export function groupStep(requested, period, analyst) {
  const allowed = stepOptions(analyst).map(({ value }) => value);
  const step = isStep(requested) ? requested : openingScale(period);
  return fitStep(step, allowed).step;
}

 
export const isAutoStep = (requested) => !isStep(requested);



export function fitStep(step, allowed, { auto = false } = {}) {
  if (allowed.includes(step)) return { step, fitted: false };
  const at = STEPS.indexOf(step);
  const [nearest] = [...allowed].sort((left, right) =>
    Math.abs(STEPS.indexOf(left) - at) - Math.abs(STEPS.indexOf(right) - at) || STEPS.indexOf(right) - STEPS.indexOf(left));
  return { step: nearest, fitted: !auto };
}

 
export function stepNote(step, reason = '') {
  return reason ? `${STEP_PHRASE[step]}: ${reason}` : STEP_PHRASE[step];
}
