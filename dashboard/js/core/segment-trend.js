


import { addDays, isoDate, parseIso, weekdayOf } from './dates.js';
import { trendOf, voc } from './metrics.js';
import { roundDelta } from './round.js';

 
export const TREND_POINTS = 3;

const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const pad = (value) => String(value).padStart(2, '0');

function monthBounds(year, month) {
  return { from: isoDate(new Date(Date.UTC(year, month, 1))), to: isoDate(new Date(Date.UTC(year, month + 1, 0))) };
}

 
const RUNNING = ['month', 'quarter'];
const running = (period) => period?.complete === false && RUNNING.includes(period.preset);

 
export function trendStep(period) {
  if (!period?.from || !period?.to) return null;
  if (running(period)) return period.preset;
  const start = parseIso(period.from);
  const year = start.getUTCFullYear();
  const month = start.getUTCMonth();
  if (period.from === monthBounds(year, month).from && period.to === monthBounds(year, month).to) return 'month';
  if (month % 3 === 0 && period.from === monthBounds(year, month).from && period.to === monthBounds(year, month + 2).to) return 'quarter';
  return 'week';
}



export function trendSteps(period, count = TREND_POINTS) {
  const step = trendStep(period);
  if (!step) return [];
  const steps = [];
  if (step === 'month' || step === 'quarter') {
    const size = step === 'month' ? 1 : 3;
    const start = parseIso(period.from);
    for (let index = count - 1; index >= 0; index -= 1) {
      const first = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - index * size, 1));
      const bounds = { from: isoDate(first), to: monthBounds(first.getUTCFullYear(), first.getUTCMonth() + size - 1).to };
      const label = step === 'month' ? MONTHS[first.getUTCMonth()] : `Q${Math.floor(first.getUTCMonth() / 3) + 1}`;
      steps.push({ ...bounds, label });
    }
     
    if (running(period)) steps[steps.length - 1] = { ...steps.at(-1), to: period.to, partial: true };
    return steps;
  }
  const end = parseIso(period.to);
  const monday = addDays(end, -((weekdayOf(period.to) + 6) % 7));
  for (let index = count - 1; index >= 0; index -= 1) {
    const from = addDays(monday, -7 * index);
    steps.push({ from: isoDate(from), to: isoDate(addDays(from, 6)), label: `${pad(from.getUTCDate())}.${pad(from.getUTCMonth() + 1)}` });
  }
  return steps;
}

 
export function trendValues(rows, steps) {
  return steps.map(({ from, to }) => voc(rows.filter(({ appeal_date: date }) => date >= from && date <= to)));
}



export function trendDirection(values) {
  const shown = values.filter((value) => value !== null);
  if (shown.length < 2) return null;
  return trendOf(roundDelta(shown.at(-1) - shown[0]));
}

 
export const MIN_TREND_SPAN = 0.1;



export function sharedTrendDomain(series, minSpan = MIN_TREND_SPAN) {
  const finite = (list) => list.flatMap(({ values }) => values).filter(Number.isFinite);
  const pool = finite(series.filter(({ sufficient }) => sufficient));
  const values = pool.length ? pool : finite(series);
  if (!values.length) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max - min >= minSpan) return { min, max };
  const center = (min + max) / 2;
  return { min: center - minSpan / 2, max: center + minSpan / 2 };
}



export function domainWithBand(domain, band) {
  if (!domain || !band) return domain;
  return { min: Math.min(domain.min, band.min), max: Math.max(domain.max, band.max) };
}

 
export function clampToDomain(values, domain) {
  if (!domain) return values;
  return values.map((value) => (value === null ? null : Math.min(domain.max, Math.max(domain.min, value))));
}
