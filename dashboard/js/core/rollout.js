


import { complaintProblemsOf } from './analytical-causes.js';
import { CATEGORY_CUT, versionKey, versionOs, versionRowKey } from './antidrivers.js';
import { dayCount, daysBetween, shiftDay } from './dates.js';
import { distributionForDisplay } from './distribution.js';
import { DIMENSIONS } from './dimensions.js';
import { deltaOf, summarize, voc } from './metrics.js';
import { pinKey } from './pin-list.js';
import { roundShare, roundVoc } from './round.js';
import { benjaminiHochberg, normalTail } from './significance.js';
import { buildTimeSeries } from './timeseries.js';

export const PIN_KINDS = ['U-pin', 'X-pin'];
 
export const MINIMUM_CLIENTS = 30;
export const ALPHA = 0.05;

export function validatePins(data) {
  if (!data?.items || typeof data.items !== 'object') throw new Error('pins: ожидался объект items (data-model §7)');
  return data;
}

 
const vocGap = (left, right) => deltaOf(roundVoc(left), roundVoc(right));
const shareGap = (left, right) => deltaOf(roundShare(left), roundShare(right));

const indexes = new WeakMap();
 
function indexOf(data) {
  if (!indexes.has(data)) {
    const byCode = new Map();
    const known = PIN_KINDS.map(() => new Set());
    for (const [code, pair] of Object.entries(data.items)) {
      const keys = PIN_KINDS.map((_, kind) => pinKey(pair[kind]));
      byCode.set(code, keys);
      keys.forEach((key, kind) => { if (key !== null) known[kind].add(key); });
    }
    indexes.set(data, { byCode, known });
  }
  return indexes.get(data);
}

 
export function matchPins(pins, data) {
  const { known } = indexOf(data);
  const matched = known.map((set) => pins.filter((pin) => set.has(pin)).length);
  const kind = matched[1] > matched[0] ? 1 : 0;
  return { kind, matched: matched[kind], total: pins.length };
}

 
export function splitByPins(rows, pins, data, kind, date = null) {
  const { byCode } = indexOf(data);
  const listed = new Set(pins);
  const groups = { inside: { rows: [], keys: [] }, outside: { rows: [], keys: [] } };
  let unknown = 0;
  for (const row of rows) {
    const key = byCode.get(row.voc_ccode)?.[kind] ?? null;
    const started = !date || row.appeal_date >= date;
    if (started && key === null) {
      unknown += 1;
      continue;
    }
    const group = started && listed.has(key) ? groups.inside : groups.outside;
    group.rows.push(row);
    group.keys.push(key ?? row.voc_ccode);
  }
  return { ...groups, unknown };
}

const sizesCache = new WeakMap();

 
function sizesOf(group) {
  if (!sizesCache.has(group)) {
    const byClient = new Map();
    for (const key of group.keys) byClient.set(key, (byClient.get(key) ?? 0) + 1);
    let squares = 0;
    for (const size of byClient.values()) squares += size * size;
    sizesCache.set(group, { byClient, clients: byClient.size, ratings: group.keys.length, squares });
  }
  return sizesCache.get(group);
}



function differenceP(gap, { variance, squares, clientSquares }, sizes) {
  const pairs = sizes.reduce((sum, size) => sum + size.squares - size.ratings, 0);
  const repeat = pairs && variance ? Math.min(1, Math.max(0, (clientSquares - squares) / (variance * pairs))) : 0;
  const error = Math.sqrt(sizes.reduce((sum, size) => sum + (variance / size.ratings) * (1 + repeat * (size.squares / size.ratings - 1)), 0));
  return error === 0 ? 1 : 2 * normalTail(Math.abs(gap) / error);
}

 
const MINIMUM_EXPECTED = 5;
const enoughEvents = (events, [left, right]) => (events * Math.min(left.ratings, right.ratings)) / (left.ratings + right.ratings) >= MINIMUM_EXPECTED;
const enoughClients = (sizes) => sizes.every(({ clients }) => clients >= MINIMUM_CLIENTS);

function vocP(groups) {
  const sizes = groups.map(sizesOf);
  if (!enoughClients(sizes)) return null;
  const marks = groups.flatMap(({ rows }) => rows.map(({ mark }) => mark));
  const mean = marks.reduce((sum, mark) => sum + mark, 0) / marks.length;
  const squares = marks.reduce((sum, mark) => sum + (mark - mean) ** 2, 0);
  let clientSquares = 0;
  for (const { rows, keys } of groups) {
    const sums = new Map();
    rows.forEach(({ mark }, index) => sums.set(keys[index], (sums.get(keys[index]) ?? 0) + mark - mean));
    for (const sum of sums.values()) clientSquares += sum * sum;
  }
  return differenceP(voc(groups[0].rows) - voc(groups[1].rows), { variance: squares / (marks.length - 1), squares, clientSquares }, sizes);
}

 
export function vocVerdict(inside, outside) {
  const p = vocP([inside, outside]);
  if (p === null) return 'few';
  return p < ALPHA ? 'differs' : 'same';
}

 
function withVerdicts(items) {
  const threshold = benjaminiHochberg(items.map(({ p }) => p).filter((p) => p !== null), ALPHA);
  return items.map(({ p, ...item }) => ({ ...item, verdict: p === null ? 'few' : p <= threshold ? 'differs' : 'same' }));
}

const statsOf = (group) => ({ ...summarize(group.rows), clients: sizesOf(group).clients });

 
export function compareGroups(split) {
  const inside = statsOf(split.inside);
  const outside = statsOf(split.outside);
  return {
    inside,
    outside,
    unknown: split.unknown,
    delta: { voc: vocGap(inside.voc, outside.voc), shareLow: shareGap(inside.shareLow, outside.shareLow) },
    verdict: vocVerdict(split.inside, split.outside),
  };
}

 
export function periodBefore(date, period) {
  if (date > period.to) return null;
  const days = dayCount({ from: date > period.from ? date : period.from, to: period.to });
  return { from: shiftDay(date, -days), to: shiftDay(date, -1) };
}

 
export function rolloutMark(points, date) {
  const index = points.findIndex(({ from, to }) => from <= date && date <= to);
  if (index === -1) return null;
  const place = index - 0.5 + daysBetween(points[index].from, date) / dayCount(points[index]);
  return Math.min(points.length - 1, Math.max(0, place));
}

 
export function rolloutScale(period) {
  const days = dayCount(period);
  if (days <= 14) return 'day';
  return days <= 124 ? 'week' : 'month';
}

 
export function rolloutSeries(split, period, scale = rolloutScale(period)) {
  const outside = buildTimeSeries(split.outside.rows, period, scale);
  return {
    scale,
    points: buildTimeSeries(split.inside.rows, period, scale).map((inside, index) => ({
      from: inside.from, to: inside.to, inside, outside: outside[index], delta: vocGap(inside.voc, outside[index].voc),
    })),
  };
}

 
function groupValues({ rows, keys }, valuesOf) {
  const found = new Map();
  rows.forEach((row, index) => {
    for (const value of new Set(valuesOf(row))) {
      if (!found.has(value)) found.set(value, { rows: [], keys: [] });
      found.get(value).rows.push(row);
      found.get(value).keys.push(keys[index]);
    }
  });
  return found;
}

const byCount = (left, right) => right.inside.count - left.inside.count || right.outside.count - left.outside.count || left.name.localeCompare(right.name, 'ru');
const EMPTY_GROUP = { rows: [], keys: [] };

 
function complaintsOf({ rows, keys }, namesOf) {
  const found = new Map();
  rows.forEach((row, index) => {
    for (const name of namesOf(row)) {
      if (!found.has(name)) found.set(name, { count: 0, byClient: new Map() });
      const problem = found.get(name);
      problem.count += 1;
      problem.byClient.set(keys[index], (problem.byClient.get(keys[index]) ?? 0) + 1);
    }
  });
  return found;
}

const NO_COMPLAINTS = { count: 0, byClient: new Map() };

 
function problemP(problems, sizes) {
  const events = problems[0].count + problems[1].count;
  if (!enoughClients(sizes) || !enoughEvents(events, sizes)) return null;
  const total = sizes[0].ratings + sizes[1].ratings;
  const mean = events / total;
  const squares = events * (1 - mean);
  let clientSquares = mean * mean * (sizes[0].squares + sizes[1].squares);
  problems.forEach(({ byClient }, index) => {
    for (const [key, count] of byClient) clientSquares += count * count - 2 * mean * count * sizes[index].byClient.get(key);
  });
  const gap = problems[0].count / sizes[0].ratings - problems[1].count / sizes[1].ratings;
  return differenceP(gap, { variance: squares / (total - 1), squares, clientSquares }, sizes);
}

 
function compareComplaints(split, namesOf) {
  const groups = [split.inside, split.outside];
  const sizes = groups.map(sizesOf);
  const found = groups.map((group) => complaintsOf(group, namesOf));
  return withVerdicts([...new Set(found.flatMap((map) => [...map.keys()]))].map((name) => {
    const problems = found.map((map) => map.get(name) ?? NO_COMPLAINTS);
    const [inside, outside] = problems.map(({ count }, index) => ({ count, value: sizes[index].ratings ? roundShare((count * 100) / sizes[index].ratings) : null }));
    return { name, inside, outside, delta: shareGap(inside.value, outside.value), p: problemP(problems, sizes) };
  })).sort(byCount);
}

export const compareProblems = (split, reference) => compareComplaints(split, (row) => complaintProblemsOf(row, reference));

 
export const compareCategories = (split, reference) => compareComplaints(split, (row) => (row.mark > 4 ? [] : CATEGORY_CUT.values(row, reference)));

const loweredCount = (groups) => groups.reduce((sum, { rows }) => sum + rows.filter(({ mark }) => mark < 5).length, 0);

 
export function compareVoc(split, reference, key) {
  const dimension = DIMENSIONS.find((item) => item.key === key);
  return compareVocBy(split, (row) => dimension.values(row, reference));
}



export function compareVersions(split, os = null) {
  return compareVocBy(split, (row) => {
    const code = versionOs(row);
    if (!code || (os && code !== os)) return [];
    return [os ? versionKey(row.app_version) : versionRowKey(row)];
  });
}

function compareVocBy(split, valuesOf) {
  const [inside, outside] = [split.inside, split.outside].map((group) => groupValues(group, valuesOf));
  return withVerdicts([...inside].map(([name, group]) => {
    const others = outside.get(name) ?? EMPTY_GROUP;
    const values = [voc(group.rows), voc(others.rows)].map(roundVoc);
    const groups = [group, others];
    return {
      name,
      inside: { count: group.rows.length, value: values[0] },
      outside: { count: others.rows.length, value: values[1] },
      delta: vocGap(...values),
       
      p: enoughEvents(loweredCount(groups), groups.map(sizesOf)) ? vocP(groups) : null,
    };
  })).sort(byCount);
}

 
const SCALE_PAD = 0.08;



export function gapScale(rows, limits) {
  const values = rows.flatMap(({ inside, outside }) => [inside.value, outside.value]).filter((value) => value !== null);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = Math.max(limits.span, (high - low) * (1 + 2 * SCALE_PAD));
  const min = Math.max(limits.min, Math.min((low + high - span) / 2, limits.max - span));
  const max = Math.min(limits.max, min + span);
  return { min, max, at: (value) => ((value - min) * 100) / (max - min) };
}

 
export function compareMarks(split) {
  const [inside, outside] = [split.inside, split.outside].map(({ rows }) => distributionForDisplay(rows));
  return inside.map((item, index) => ({ score: item.mark, inside: item, outside: outside[index] })).reverse();
}
