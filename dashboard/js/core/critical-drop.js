


import { ANOMALY_MIN_WINDOW_VALUES, ANOMALY_WINDOW_DAYS, BELOW } from './anomalies.js';
import { MARKS } from './metrics.js';
import { benjaminiHochberg, normalTail } from './significance.js';

 
export const CRITICAL_DROP_ALPHA = 0.01;


export const CRITICAL_DROP_FDR = 0.05;
 
export const CRITICAL_DROP_Z = 2.32635;
 
export const CRITICAL_DROP_MIN = 0.1;
 
export const CRITICAL_DROP_MIN_WINDOW_RATINGS = 30;
 
export const CRITICAL_DROP_EXACT_RATINGS = 300;

 
export const CRITICAL_DROP_EVENT_DAYS = 3;

const EPSILON = 1e-9;
const TOP_MARK = MARKS.at(-1);
 
const SMOOTHING = 0.5;

function smoothedShares(counts, total) {
  const denominator = total + SMOOTHING * MARKS.length;
  return MARKS.map((mark) => ({ loss: TOP_MARK - mark, share: (counts[mark] + SMOOTHING) / denominator }));
}



export function dropTail(windowCounts, windowRatings, n, lost) {
  if (lost <= 0) return 1;
  const shares = smoothedShares(windowCounts, windowRatings);
  let below = new Float64Array(lost);
  below[0] = 1;
  for (let rating = 0; rating < n; rating += 1) {
    const next = new Float64Array(lost);
    for (let sum = 0; sum < lost; sum += 1) {
      if (below[sum] === 0) continue;
      for (const { loss, share } of shares) {
        if (sum + loss < lost) next[sum + loss] += below[sum] * share;
      }
    }
    below = next;
  }
  return Math.max(0, 1 - below.reduce((total, value) => total + value, 0));
}

function windowOf(history) {
  const counts = Object.fromEntries(MARKS.map((mark) => [mark, 0]));
  let ratings = 0;
  let sum = 0;
  for (const day of history) {
    ratings += day.n;
    sum += day.mean * day.n;
    for (const mark of MARKS) counts[mark] += day.counts[mark];
  }
  const mean = sum / ratings;
  const spread = MARKS.reduce((total, mark) => total + counts[mark] * (mark - mean) ** 2, 0) / Math.max(1, ratings - 1);
  return { counts, ratings, mean, variance: Math.max(spread, smoothedVariance(counts, ratings)) };
}

 
function smoothedVariance(counts, ratings) {
  const shares = smoothedShares(counts, ratings);
  const meanLoss = shares.reduce((total, { loss, share }) => total + loss * share, 0);
  return shares.reduce((total, { loss, share }) => total + share * (loss - meanLoss) ** 2, 0);
}



function betweenDayVariance(ordinary, base) {
  if (ordinary.length < 2) return 0;
  const weights = ordinary.map(({ n }) => n / base.variance);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const center = ordinary.reduce((sum, { mean }, index) => sum + weights[index] * mean, 0) / total;
  const excess = ordinary.reduce((sum, { mean }, index) => sum + weights[index] * (mean - center) ** 2, 0) - (ordinary.length - 1);
  const scale = total - weights.reduce((sum, weight) => sum + weight ** 2, 0) / total;
  return scale > 0 ? Math.max(0, excess / scale) : 0;
}

 
function errorOf(day, base, between) {
  return Math.sqrt(base.variance / day.n + base.variance / base.ratings + between);
}

 
function tailWithoutWorst(day, base) {
  const lost = MARKS.reduce((total, mark) => total + (TOP_MARK - mark) * day.counts[mark], 0);
  const worst = TOP_MARK - MARKS.find((mark) => day.counts[mark] > 0);
  return dropTail(base.counts, base.ratings, day.n - 1, lost - worst);
}



function pValueOf(day, base, between, drop, minDrop) {
  if (drop < minDrop - EPSILON) return 1;
  const p = normalTail(drop / errorOf(day, base, between));
  if (p > CRITICAL_DROP_FDR || day.n > CRITICAL_DROP_EXACT_RATINGS) return p;
  return Math.max(p, tailWithoutWorst(day, base));
}

 
function currentSeriesStart(samples, verdicts, first, index) {
  let start = index;
  for (let day = index - 1; day >= first; day -= 1) {
    if (!samples[day]) continue;
    if (!verdicts[day]?.direction) break;
    start = day;
  }
  return start;
}

function isLongSeriesDay(verdicts, day) {
  if (!verdicts[day]?.direction) return false;
  let from = day;
  let to = day;
  while (verdicts[from - 1]?.direction) from -= 1;
  while (verdicts[to + 1]?.direction) to += 1;
  return to - from + 1 >= CRITICAL_DROP_EVENT_DAYS;
}



function ordinaryDays(samples, verdicts, first, index) {
  const start = currentSeriesStart(samples, verdicts, first, index);
  return samples.slice(first, start).filter((sample, offset) => sample && !isLongSeriesDay(verdicts, first + offset));
}



export function hasDropWindow(samples, index, window = ANOMALY_WINDOW_DAYS) {
  if (!samples[index]) return false;
  const history = samples.slice(Math.max(0, index - window), index).filter(Boolean);
  return history.length >= ANOMALY_MIN_WINDOW_VALUES
    && history.reduce((ratings, { n }) => ratings + n, 0) >= CRITICAL_DROP_MIN_WINDOW_RATINGS;
}



export function dropVerdicts(samples, options = {}) {
  return dropVerdictsAcross([samples], options)[0];
}

 
function fingerprint(samples) {
  return samples.map((day) => (day ? MARKS.map((mark) => day.counts[mark]).join('.') : '')).join(',');
}



export function dropVerdictsAcross(seriesList, { window = ANOMALY_WINDOW_DAYS, minDropOf = () => CRITICAL_DROP_MIN } = {}) {
  const firstOf = new Map();
  const unique = [];
  const sourceOf = seriesList.map((samples) => {
    const print = fingerprint(samples);
    if (!firstOf.has(print)) {
      firstOf.set(print, unique.length);
      unique.push(samples);
    }
    return firstOf.get(print);
  });
  const length = unique.reduce((longest, samples) => Math.max(longest, samples.length), 0);
  const verdicts = unique.map(() => []);
  for (let index = 0; index < length; index += 1) {
    const pending = unique.map((samples, at) => {
      const day = samples[index];
      const first = Math.max(0, index - window);
      const history = samples.slice(first, index).filter(Boolean);
      if (!day || history.length < ANOMALY_MIN_WINDOW_VALUES) return null;
      const base = windowOf(history);
      const drop = base.mean - day.mean;
      const between = betweenDayVariance(ordinaryDays(samples, verdicts[at], first, index), base);
      const tested = base.ratings >= CRITICAL_DROP_MIN_WINDOW_RATINGS;
      const minDrop = minDropOf(base.mean);
      return { day, base, drop, minDrop, between, windowValues: history.length, p: tested ? pValueOf(day, base, between, drop, minDrop) : null };
    });
     
    const corrected = benjaminiHochberg(pending.filter((item) => item && item.p !== null).map(({ p }) => p), CRITICAL_DROP_FDR);
    const threshold = Math.min(CRITICAL_DROP_ALPHA, corrected);
    pending.forEach((item, at) => {
      if (!item) {
        verdicts[at].push(null);
        return;
      }
      const { day, base, drop, minDrop, between, p } = item;
      const direction = p !== null && threshold >= 0 && p <= threshold && drop >= minDrop - EPSILON ? BELOW : null;
      const previous = verdicts[at][index - 1];
      verdicts[at].push({
        value: day.mean,
        mean: base.mean,
        delta: -drop,
        deviation: -drop / errorOf(day, base, between),
        direction,
        streak: direction ? (previous?.direction === direction ? previous.streak + 1 : 1) : 0,
        windowValues: item.windowValues,
      });
    });
  }
  return sourceOf.map((at) => verdicts[at]);
}
