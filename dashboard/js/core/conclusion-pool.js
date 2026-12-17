


import { complaintValues } from './analytical-causes.js';
import { MOBILE_CHANNEL, DIMENSIONS, metricSegments, osName } from './dimensions.js';
import { UNLABELLED } from './breakdown.js';
import { NO_VERSION, numberedVersionKey } from './antidrivers.js';
import { periodFactors } from './conclusions.js';
import { ABOVE, BELOW } from './anomalies.js';
import { ANOMALY_EVENT, INCIDENT_EVENT, ROLLOUT_EVENT, SUSTAINED_EVENT, sortEvents } from './calendar.js';
import { compareKeys } from './metrics.js';
import { roundDelta } from './round.js';

 
export const MIN_CANDIDATE_RATINGS = 30;

export const UP = 'up';
export const DOWN = 'down';
export const FLAT = 'flat';

const TRIGGER = DIMENSIONS.find(({ key }) => key === 'trigger');
const SEGMENTS = new Set(metricSegments());

 
export const CANDIDATE_TYPES = [
  { type: 'trigger', caption: 'Триггер', project: (row, reference) => TRIGGER.values(row, reference) },
  

  { type: 'segment', caption: 'Сегмент', context: true, project: (row) => (SEGMENTS.has(row.segment) ? [row.segment] : []) },
  { type: 'os', caption: 'ОС', context: true, mobile: true, project: (row) => [osName(row.device_os)].filter(Boolean) },
  { type: 'app_version', caption: 'Версия', mobile: true, project: (row) => [numberedVersionKey(row)].filter(Boolean) },
  { type: 'problem', caption: 'Проблема', growing: true, project: (row, reference) => complaintValues(row, 'problem', reference) },
];

const NOT_CAUSES = new Set([UNLABELLED, NO_VERSION]);

 
function keysOf(rows, project, reference) {
  const keys = new Set();
  for (const row of rows) for (const key of project(row, reference) ?? []) if (key !== null && key !== undefined && key !== '') keys.add(key);
  return keys;
}



function sliceKeys(previous, current, project, reference) {
  const rows = [...previous, ...current];
  if (!rows.length) return new Set();
  let common = null;
  for (const row of rows) {
    const keys = new Set(project(row, reference) ?? []);
    common = common === null ? keys : new Set([...common].filter((key) => keys.has(key)));
    if (!common.size) break;
  }
  return common;
}

const strongest = (left, right) => Math.abs(right.impact) - Math.abs(left.impact) || compareKeys(left.name, right.name);



export function candidatePool(previous, current, { reference = null, label = (_dimension, key) => key } = {}) {
  const mobile = current.some((row) => row.channel === MOBILE_CHANNEL);
  let base = null;
  const candidates = [];
  for (const source of CANDIDATE_TYPES) {
    if (source.mobile && !mobile) continue;
    const project = (row) => source.project(row, reference);
    const result = periodFactors(previous, current, project, label, source.type);
    base ??= result;
    const keys = new Set([...keysOf(previous, source.project, reference), ...keysOf(current, source.project, reference)]);
    if (keys.size < 2) continue;
    const everywhere = sliceKeys(previous, current, source.project, reference);
    for (const factor of [...result.positive, ...result.negative]) {
      if (NOT_CAUSES.has(factor.key) || NOT_CAUSES.has(factor.name) || everywhere.has(factor.key)) continue;
      if (factor.ratings < MIN_CANDIDATE_RATINGS) continue;
      if (source.growing && !(factor.ratings > factor.previousRatings)) continue;
      candidates.push({ ...factor, type: source.type, caption: source.caption, context: Boolean(source.context) });
    }
  }
  const { previousVoc = null, currentVoc = null, delta = null } = base ?? periodFactors(previous, current, () => [], label);
  candidates.sort(strongest);
  

  const kept = new Map();
  for (const candidate of candidates) {
    const held = kept.get(candidate.name);
    if (!held || (held.context && !candidate.context)) kept.set(candidate.name, candidate);
  }
  const unique = candidates.filter((candidate) => kept.get(candidate.name) === candidate);
  candidates.length = 0;
  candidates.push(...unique);
  return {
    previousVoc,
    currentVoc,
    delta,
    candidates,
    positive: candidates.filter(({ impact }) => impact > 0),
    negative: candidates.filter(({ impact }) => impact < 0),
  };
}

 
export function directionOf(delta) {
  if (delta === null || !Number.isFinite(delta)) return null;
  const shown = roundDelta(delta);
  return shown > 0 ? UP : shown < 0 ? DOWN : FLAT;
}

const concrete = (candidates) => candidates.filter(({ context }) => !context);



export function directionCandidates(pool) {
  const direction = directionOf(pool.delta);
  if (direction === UP) return concrete(pool.positive);
  if (direction === DOWN) return concrete(pool.negative);
  if (direction === FLAT) {
    const [first] = concrete(pool.candidates);
    return first ? concrete(first.impact > 0 ? pool.positive : pool.negative) : [];
  }
  return [];
}



export function mainConclusion(pool) {
  const direction = directionOf(pool.delta);
  const ranked = directionCandidates(pool);
  const main = ranked[0] ?? null;
  if (!main) return { direction, delta: pool.delta, main: null, second: null };
  const sameSign = main.impact > 0 ? pool.positive : pool.negative;
  const second = sameSign.find(({ context }) => context) ?? ranked.find((candidate) => candidate.type !== main.type) ?? null;
  return { direction, delta: pool.delta, main, second };
}

 
const EVENT_FITS = {
  [DOWN]: (event) => [INCIDENT_EVENT, SUSTAINED_EVENT, ROLLOUT_EVENT].includes(event.kind) || (event.kind === ANOMALY_EVENT && event.direction === BELOW),
  [UP]: (event) => event.kind === ROLLOUT_EVENT || (event.kind === ANOMALY_EVENT && event.direction === ABOVE),
  [FLAT]: (event) => [INCIDENT_EVENT, SUSTAINED_EVENT, ROLLOUT_EVENT].includes(event.kind),
};

 
export function contextEvent(events, period, direction) {
  const fits = EVENT_FITS[direction];
  if (!fits || !period) return null;
  const inPeriod = (events ?? []).filter((event) => event?.date >= period.from && event.date <= period.to && fits(event));
  return inPeriod.length ? sortEvents(inPeriod, 'influence')[0] : null;
}
