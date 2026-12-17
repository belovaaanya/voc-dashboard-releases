

import { ignoredCauseKey } from './analytical-causes.js';
import { CATEGORY_CUT, INFLUENCE_NEUTRAL, influenceOf } from './antidrivers.js';
import { UNLABELLED, UNMAPPED, breakdown } from './breakdown.js';
import { dashboardRows } from './cashback.js';
import { dayCount, latestDate, shiftDay, weekdayOf } from './dates.js';
import { MIN_CANDIDATE_RATINGS } from './conclusion-pool.js';
import { DIMENSIONS, MOBILE_CHANNEL, OS_ANDROID, OS_IOS, metricSegments, osCode, osName } from './dimensions.js';
import { normalizeLabel } from './labels.js';
import { MARKS, negativeFeedback, voc } from './metrics.js';
import { calendarRange, metricsBase, previousPeriod } from './period.js';
import { planFor } from './plan.js';
import { recentCache } from './recent.js';
import { roundImpact } from './round.js';
import { MINIMUM_RATINGS, sampleSufficiency } from './sufficiency.js';
import { damageOf, negativeBase, negativeShare } from './verbatim.js';
import { buildTimeSeries } from './timeseries.js';
import { VOC_21, missingWeighted, weightedMeasure } from './voc-weighted.js';

 
export const STABILITY_PLAN = -0.055;
 
const STABILITY_CROSS = 'сбои / тех. проблемы';
 
const TREND_MONTHS = 6;
const TABLE_MONTHS = 3;
 
const NOTE_SHIFT = 0.01;
 
const GROUP_CATEGORIES = 3;
const HIDDEN_GROUPS = new Set(['прочее']);
 
export const SHOWN_GROUPS = 3;

const PRODUCT = DIMENSIONS.find(({ key }) => key === 'product');

const MONTH_RE = /^\d{4}-\d{2}$/;

export function shiftMonth(month, delta) {
  const [year, number] = month.split('-').map(Number);
  const index = year * 12 + number - 1 + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

const monthRange = (month) => calendarRange('month', `${month}-01`);



export function filledFrom(...series) {
  const start = series[0].findIndex((_, index) => series.some((values) => values[index] !== null));
  return start < 0 ? 0 : start;
}

 
const monthsCache = recentCache(1);

 
export function monthsOf(rows) {
  return monthsCache(rows, rows.length, () => {
    const months = new Set();
    for (const { appeal_date: date } of rows) if (typeof date === 'string') months.add(date.slice(0, 7));
    return [...months].filter((month) => MONTH_RE.test(month)).sort();
  });
}

 
export function defaultMonth(rows) {
  const months = monthsOf(rows);
  if (!months.length) return null;
  const last = months.at(-1);
  return latestDate(rows) >= monthRange(last).to || months.length === 1 ? last : months.at(-2);
}

const inRange = (rows, { from, to }) => rows.filter(({ appeal_date: date }) => date >= from && date <= to);
const inMonth = (rows, month) => inRange(rows, monthRange(month));

const dkoValues = (reference) => (row) => CATEGORY_CUT.values(row, reference);
const segmentOf = (row) => row.segment || null;

 
const LOGIN_CATEGORY = 'Проблемы с входом / регистрацией';
const LOGIN_CATEGORY_OLD = new Set(['Проблемы со входом / регистрацией в АБМ', 'Проблемы со входом / регистрацией в НИБ'].map(normalizeLabel));
const NO_CATEGORY = 'Нет категории';

 
function reportCategory(category, group) {
  if (group && normalizeLabel(category) === normalizeLabel(group)) return NO_CATEGORY;
  return LOGIN_CATEGORY_OLD.has(normalizeLabel(category)) ? LOGIN_CATEGORY : category;
}

const ratingsVoc = (rows) => ({ voc: voc(rows), count: rows.length });

function vocPair(rows, reference) {
  return { voc: voc(dashboardRows(rows, { includeCashback: false }, reference)), raw: voc(rows), count: rows.length };
}

 
function categoryShares(rows, reference) {
  const values = dkoValues(reference);
  const base = negativeBase(rows, values);
  const byCategory = new Map();
  const byGroup = new Map();
  for (const row of rows) {
    const found = values(row);
    const group = row.category_group ?? null;
    for (const category of found) {
       
      const name = reportCategory(category, group);
      const key = JSON.stringify([group, name]);
      if (!byCategory.has(key)) byCategory.set(key, { rows: [], name, group });
      byCategory.get(key).rows.push(row);
    }
    if (found.length && row.category_group) {
      if (!byGroup.has(row.category_group)) byGroup.set(row.category_group, []);
      byGroup.get(row.category_group).push(row);
    }
  }
  const complaintsOf = (list) => list.filter(({ mark }) => mark < MARKS.at(-1)).length;
  const sharesOf = (list) => ({ share: base.labeled ? complaintsOf(list) / base.labeled : 0, lossShare: negativeShare(list, base) ?? 0 });
  return {
    base,
    gap: base.gap,
    categories: new Map([...byCategory].map(([key, { rows: list, name, group }]) => [key, { name, group, ...sharesOf(list), complaints: complaintsOf(list) }])),
    groups: new Map([...byGroup].map(([name, list]) => [name, sharesOf(list)])),
  };
}

 
function segmentNote(current, previous) {
  const shifts = [...current.categories].map(([key, { name, share }]) => [name, share - (previous.categories.get(key)?.share ?? 0)]);
  for (const [key, { name, share }] of previous.categories) if (!current.categories.has(key)) shifts.push([name, -share]);
  const fell = shifts.filter(([, shift]) => shift <= -NOTE_SHIFT).sort((left, right) => left[1] - right[1]).slice(0, 3).map(([name]) => name);
  const rose = shifts.filter(([, shift]) => shift >= NOTE_SHIFT).sort((left, right) => right[1] - left[1]).slice(0, 2).map(([name]) => name);
  const parts = [];
  if (fell.length) parts.push(`Снизился негатив: ${fell.join(', ')}`);
  if (rose.length) parts.push(`Вырос негатив: ${rose.join(', ')}`);
  return parts.length ? `${parts.join('. ')}.` : 'Заметных сдвигов негатива нет.';
}

 
function weekBucketsOf(rows, weeks) {
  const inWeeks = rows.filter(({ appeal_date: date }) => date >= weeks.from && date <= weeks.to);
  return buildTimeSeries([], weeks, 'week').map(({ from: weekFrom, to: weekTo }) => ({
    from: weekFrom, to: weekTo, ratings: inWeeks.filter(({ appeal_date: date }) => date >= weekFrom && date <= weekTo),
  }));
}

 
export function monthWeeks(month) {
  const { from, to } = monthRange(month);
  return { from: shiftDay(from, -((weekdayOf(from) + 6) % 7)), to: shiftDay(to, (7 - weekdayOf(to)) % 7) };
}



export function digestWeeks(month, rows) {
  const full = monthWeeks(month);
  const dataEnd = latestDate(rows);
  if (!dataEnd || dataEnd >= monthRange(month).to) return full;
  const count = Math.round((Date.parse(full.to) - Date.parse(full.from)) / 86400000 + 1) / 7;
  const to = shiftDay(dataEnd, (7 - weekdayOf(dataEnd)) % 7);
  return { from: shiftDay(to, -(count * 7) + 1), to };
}

 
export function stabilityDamage(rows, reference) {
  const base = negativeBase(rows, dkoValues(reference));
  const share = negativeShare(rows.filter((row) => normalizeLabel(row.category_cross) === STABILITY_CROSS), base);
  const damage = damageOf(share, base);
  return damage === null ? null : -damage;
}



export function buildDigest({ rows, month, reference, channel }) {
  const trendMonths = Array.from({ length: TREND_MONTHS }, (_, index) => shiftMonth(month, index - TREND_MONTHS + 1));
  const tableMonths = trendMonths.slice(-TABLE_MONTHS);
  const byMonth = new Map(trendMonths.concat(shiftMonth(month, -TREND_MONTHS)).map((key) => [key, inMonth(rows, key)]));
  const current = byMonth.get(month);
  const previous = byMonth.get(shiftMonth(month, -1));
  const now = vocPair(current, reference);
  const before = vocPair(previous, reference);
  const { from, to } = monthRange(month);

  const weeks = digestWeeks(month, rows);
  const segments = digestSegments({ rows, weeks, current, previous, byMonth, trendMonths, reference, channel });
   
  const dataEnd = latestDate(rows);
  const period = { preset: 'month', from, to: dataEnd && dataEnd < to ? dataEnd : to, complete: !(dataEnd && dataEnd < to) };
  const planOf = (key) => {
    const range = monthRange(key);
    return planFor(reference?.plan, { channel, from: range.from, to: range.to }) ?? null;
  };
  const sharesBy = new Map(tableMonths.map((key) => [key, categoryShares(byMonth.get(key), reference)]));
  const nowShares = sharesBy.get(month);

  return {
    channel,
    month,
    months: { trend: trendMonths, table: tableMonths },
    voc: { ...now, delta: now.voc === null || before.voc === null ? null : now.voc - before.voc,
      plan: planFor(reference?.plan, { channel, from, to }) ?? null },
    weeks,
    period,
     
    trend: trendMonths.map((key) => ({ month: key, ...vocPair(byMonth.get(key), reference), plan: planOf(key) })),
    count: { value: now.count, delta: now.count - before.count, months: tableMonths.map((key) => ({ month: key, count: byMonth.get(key).length })) },
    segments,
    groups: digestGroups(nowShares, sharesBy, tableMonths),
    stability: trendMonths.map((key) => ({ month: key, damage: stabilityDamage(byMonth.get(key), reference) })),
  };
}

 
function digestSegments({ rows, weeks, current, previous, byMonth, trendMonths, reference, channel }) {
  const weekBuckets = weekBucketsOf(rows, weeks);
  return metricSegments().map((code) => {
    const pick = (list) => list.filter((row) => segmentOf(row) === code);
    const weekly = weekBuckets.map(({ from: weekFrom, to: weekTo, ratings }) => ({ from: weekFrom, to: weekTo, ...vocPair(pick(ratings), reference) }));
    const mine = vocPair(pick(current), reference);
    const was = vocPair(pick(previous), reference);
    return {
      code,
      ...mine,
      delta: mine.voc === null || was.voc === null ? null : mine.voc - was.voc,
      countDelta: mine.count - was.count,
      ratings: pick(current),
      trend: trendMonths.map((key) => ({ month: key, ...vocPair(pick(byMonth.get(key)), reference) })),
      weekly,
       
       
      spread: channel === MOBILE_CHANNEL && mine.count < MINIMUM_RATINGS ? markSpread(dashboardRows(pick(current), { includeCashback: false }, reference)) : null,
      note: mine.count ? segmentNote(categoryShares(pick(current), reference), categoryShares(pick(previous), reference)) : null,
    };
  });
}



function digestGroups(nowShares, sharesBy, tableMonths) {
  return [...nowShares.groups].filter(([name]) => !HIDDEN_GROUPS.has(normalizeLabel(name)))
    .sort((left, right) => right[1].share - left[1].share).map(([name, { share, lossShare }]) => ({
      name,
      share,
      damage: -damageOf(lossShare, nowShares),
      categories: [...nowShares.categories].filter(([, item]) => item.group === name && !HIDDEN_GROUPS.has(normalizeLabel(item.name)))
        .sort((left, right) => right[1].complaints - left[1].complaints || right[1].lossShare - left[1].lossShare).slice(0, GROUP_CATEGORIES)
        .map(([category, { name: title }]) => {
          const values = tableMonths.map((key) => {
            const found = sharesBy.get(key).categories.get(category);
            return found ? { share: found.share, complaints: found.complaints, damage: -damageOf(found.lossShare, sharesBy.get(key)) } : null;
          });
          return { name: title, shares: values.map((value) => value?.share ?? null), damages: values.map((value) => value?.damage ?? null),
            complaints: values.map((value) => value?.complaints ?? 0) };
        }),
    }));
}

 
 
export function buildProducts({ rows, month, reference }) {
  const current = dashboardRows(inMonth(rows, month), { includeCashback: false }, reference);
  return { voc: voc(current), ...productFactors(current, reference, (influence) => roundImpact(influence) !== 0) };
}



export function buildPlatforms({ rows, month, reference }) {
  const trendMonths = Array.from({ length: TREND_MONTHS }, (_, index) => shiftMonth(month, index - TREND_MONTHS + 1));
  const byMonth = new Map([...trendMonths, shiftMonth(month, -TREND_MONTHS)].map((key) => [key, inMonth(rows, key)]));
  const platforms = [OS_IOS, OS_ANDROID].map((code) => ({
    code,
    name: osName(code),
    months: trendMonths.map((key) => ({ month: key, ...vocPair(byMonth.get(key).filter((row) => osCode(row.device_os) === code), reference) })),
  }));
  const gapAt = (index) => {
    const [ios, android] = platforms.map(({ months }) => months.at(index)?.voc ?? null);
    return ios === null || android === null ? null : ios - android;
  };
  return { months: trendMonths, platforms, gap: gapAt(-1), previousGap: gapAt(-2) };
}

 
const LABEL_ROOM = 0.2;

 
export function channelLabelSide({ channel, platforms, domain }) {
  const gaps = platforms.filter((value) => value !== null && channel !== null).map((value) => (value - channel) / (domain.max - domain.min));
  const room = (side) => Math.min(Infinity, ...gaps.map((gap) => gap * side).filter((gap) => gap >= 0));
  return room(1) < LABEL_ROOM && room(-1) > room(1) ? 'below' : 'above';
}

 
const LABEL_OFFSET = 0.14;
const LABEL_HEIGHT = 0.14;



export function trendLabelSides({ channel, platforms, domain }) {
  const centre = (value, side) => (value - domain.min) / (domain.max - domain.min) + (side === 'above' ? LABEL_OFFSET : -LABEL_OFFSET);
  const channelSide = channelLabelSide({ channel, platforms, domain });
  const taken = channel === null ? [] : [centre(channel, channelSide)];
  return { channel: channelSide, platforms: platforms.map((value) => {
    if (value === null) return null;
    const side = channel !== null && value < channel ? 'below' : 'above';
    const place = centre(value, side);
    if (taken.some((other) => Math.abs(other - place) < LABEL_HEIGHT)) return null;
    taken.push(place);
    return side;
  }) };
}

 
const TINT_FROM = 0.02;
const TINT_FULL = 0.15;
 
export const TINT_HOT = 0.7;

 
export function shareScale(shares) {
  const full = Math.max(TINT_FULL, ...shares.map((share) => share ?? 0));
  return (value) => {
     
    const share = Math.round(value * 1000) / 1000;
    if (share < TINT_FROM) return { strength: 0, muted: true };
    return { strength: Math.min(1, 0.1 + 0.9 * ((share - TINT_FROM) / (full - TINT_FROM)) ** 0.8), muted: false };
  };
}

 
export function labelledPoints(values) {
  const known = values.filter((value) => value !== null);
  return new Set([values.indexOf(Math.min(...known)), values.indexOf(Math.max(...known)), values.findLastIndex((value) => value !== null)]);
}

const LABEL_GAP = 4;
 
export function collidingLabels(boxes, keys) {
  const hits = (a, b) => a.left < b.right + LABEL_GAP && b.left < a.right + LABEL_GAP && a.top < b.bottom && b.top < a.bottom;
  const kept = boxes.filter((_box, index) => keys[index]);
  const hidden = new Set();
  boxes.forEach((box, index) => {
    if (keys[index]) return;
    if (kept.some((other) => hits(box, other))) hidden.add(index);
    else kept.push(box);
  });
  return hidden;
}

 
export function weekLabelSide(values, index) {
  const neighbours = [values[index - 1], values[index + 1]].filter((value) => value !== null && value !== undefined);
  return neighbours.some((value) => value > values[index]) && neighbours.every((value) => value >= values[index]) ? 'below' : 'above';
}

 
export function markSpread(rows) {
  return [5, 4, 3, 2, 1].map((mark) => {
    const count = rows.filter((row) => row.mark === mark).length;
    return { score: mark, count, share: rows.length ? count / rows.length : null };
  });
}



export const ROLE_ORDER = ['Предприниматель', 'Альфа-Босс', 'Бухгалтер', 'Фин.эксперт'];
export const ROLE_SLOTS = ROLE_ORDER.length;


export const ROLES_PAGE_HIDDEN = ['ЛПР'];

 
const FIN_EXPERT_SEGMENTS = ['СБ', 'КИБ'];
const finExpertSegment = (row) => FIN_EXPERT_SEGMENTS.includes(row.segment);
const ROLE_RULES = {
  НИБ: {
    'Фин.эксперт': {
      match: (row) => finExpertSegment(row) && (!row.role || row.role === 'Фин.эксперт'),
    },
  },
  АБМ: {
    'Фин.эксперт': { match: (row) => finExpertSegment(row) && !row.role },
  },
};

export const markupRule = (role) => ({ match: (row) => row.role === role });

 
export function roleRule(channel, role) {
  const special = ROLE_RULES[channel]?.[role];
  const plain = markupRule(role);
  return {
    match: special?.match ?? plain.match,
    external: Boolean(special?.external),
  };
}



const OTHER_ROLES_SHOWN = 3;
function otherRoles(rows, rules) {
  const counted = (row) => [...rules.values()].some(({ match }) => match(row));
  const counts = new Map();
  for (const row of rows) {
    const { role } = row;
    if (!role || ROLES_PAGE_HIDDEN.includes(role) || rules.get(role)?.external || counted(row)) continue;
    counts.set(role, (counts.get(role) ?? 0) + 1);
  }
  const top = [...counts].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0], 'ru'))
    .map(([role, count]) => ({ role, count }));
  return { total: top.reduce((sum, { count }) => sum + count, 0), roles: top.length, top: top.slice(0, OTHER_ROLES_SHOWN) };
}



const PRODUCT_FACTORS = 3;
const PRODUCT_PLACEHOLDERS = new Set([UNLABELLED, UNMAPPED]);
const beyondNeutral = (influence) => Math.abs(influence) >= INFLUENCE_NEUTRAL;
function productFactors(rows, reference, noticeable = beyondNeutral) {
  const total = voc(rows);
  const products = breakdown(rows, (row) => PRODUCT.values(row, reference))
    .filter(({ key, mentions }) => !PRODUCT_PLACEHOLDERS.has(key) && !ignoredCauseKey('product', key)
      && mentions >= MIN_CANDIDATE_RATINGS && rows.length - mentions >= MIN_CANDIDATE_RATINGS)
    .map((group) => ({ key: group.key, voc: group.voc, mentions: group.mentions, ...influenceOf(group, rows.length, total) }))
    .filter(({ influence }) => influence !== null && noticeable(influence));
  const strongest = (sign) => products.filter(({ influence }) => influence * sign > 0)
    .sort((left, right) => (right.influence - left.influence) * sign)
    .slice(0, PRODUCT_FACTORS);
  return { drivers: strongest(1), antidrivers: strongest(-1) };
}

 
function coveredShare({ weight, coverage }) {
  const all = coverage.mappedWeight + coverage.unmappedFirings;
  return all ? weight / all : null;
}

 
const WEEKLY_LINE_DAYS = 31;
const MIN_LINE_WEEKS = 5;
const MAX_TREND_MONTHS = 12;

const monthOf = (date) => date.slice(0, 7);
const monthsBetween = (from, to) => (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7)) + 1;
const weekStart = (date) => shiftDay(date, -((weekdayOf(date) + 6) % 7));

const MONTH_PRESETS = new Set(['month', 'previous-month', 'previous-month-2']);

 
function calendarMonthOf({ preset, from, to }, lastDate) {
  const month = monthOf(from);
  if (MONTH_PRESETS.has(preset)) return month;
  const range = monthRange(month);
  const wholeMonth = to === range.to || (to === lastDate && to < range.to);
  return preset === 'custom' && from === range.from && wholeMonth ? month : null;
}



function rolePeriods(selected, lastDate) {
  const month = calendarMonthOf(selected, lastDate);
  const range = month ? monthRange(month) : selected;
  const unfinished = Boolean(month) && lastDate >= range.from && lastDate < range.to;
  const period = month ? { preset: 'month', from: range.from, to: unfinished ? lastDate : range.to, complete: !unfinished } : selected;
  const lineEnd = lastDate >= range.from && lastDate < range.to ? lastDate : range.to;
  const full = month ? monthWeeks(month) : { from: weekStart(range.from), to: shiftDay(weekStart(lineEnd), 6) };
  const weekCount = month ? dayCount(full) / 7 : Math.max(MIN_LINE_WEEKS, dayCount(full) / 7);
  const shifted = !month || unfinished;
  const lineWeeks = shifted ? { from: shiftDay(weekStart(lineEnd), -7 * (weekCount - 1)), to: shiftDay(weekStart(lineEnd), 6) } : full;
  const lastMonth = monthOf(lineEnd);
  const monthCount = Math.min(MAX_TREND_MONTHS, Math.max(TREND_MONTHS, monthsBetween(range.from, lineEnd)));
  return {
    month,
    range,
    period,
    previous: month ? { preset: 'month', ...monthRange(shiftMonth(month, -1)), complete: true } : previousPeriod(selected),
    monthsOnly: dayCount(range) > WEEKLY_LINE_DAYS,
    lineWeeks,
    weeks: { from: lineWeeks.from, to: shifted && lastDate >= lineWeeks.from && lastDate < lineWeeks.to ? lastDate : lineWeeks.to },
    weekWindow: { count: weekCount, shifted },
    trendMonths: Array.from({ length: monthCount }, (_, index) => shiftMonth(lastMonth, index - monthCount + 1)),
  };
}



export function buildRoles({ rows: channelRows, period: selected, reference, channel, dataRange = null, includeCashback = true, version = null }) {
  const weighted = version === VOC_21;
   
  const rows = weighted ? channelRows : dashboardRows(channelRows, { includeCashback }, reference);
  const lastDate = dataRange?.to ?? latestDate(rows) ?? '';
  const { month, range, period, previous: previousRange, monthsOnly, lineWeeks, weeks, weekWindow, trendMonths } = rolePeriods(selected, lastDate);
  const current = inRange(rows, range);
  const previous = inRange(rows, previousRange);
  const weekBuckets = monthsOnly ? [] : weekBucketsOf(rows, lineWeeks);
  const byMonth = new Map(trendMonths.map((key) => [key, inMonth(rows, key)]));
   
  const rules = new Map(ROLE_ORDER.map((role) => [role, weighted ? markupRule(role) : roleRule(channel, role)]));
  const roles = rows.some((row) => [...rules.values()].some(({ match }) => match(row))) ? ROLE_ORDER : [];
  return {
    channel,
    month,
    weeks,
     
    weekWindow,
    period,
     
    comparedTo: metricsBase(previousRange, channelRows),
    monthsOnly,
    months: trendMonths,
    others: otherRoles(current, rules),
    weighted,
    plan: planFor(reference?.plan, { channel, ...range, version }) ?? null,
    roles: roles.map((role) => {
      const { match } = rules.get(role);
      const pick = (list) => list.filter(match);
      const scenarios = weightedMeasure({ reference, channel, role });
      const measure = (list, range) => {
        const ratings = pick(list);
        return weighted ? { ...ratingsVoc(ratings), voc: scenarios(ratings, range).voc } : ratingsVoc(ratings);
      };
      const now = measure(current, range);
      const was = measure(previous, previousRange);
      const external = roleRule(channel, role).external && !(weighted && rows.some(match));
      const detail = weighted ? scenarios(pick(current), range) : null;
      return {
        role,
        external,
        ...now,
        missing: detail && missingWeighted(detail),
        covered: detail && coveredShare(detail),
        delta: now.voc === null || was.voc === null ? null : now.voc - was.voc,
         
        countDelta: was.count ? now.count - was.count : null,
        previousCount: was.count,
         
        sufficient: sampleSufficiency(pick(current)).sufficient,
         
        ratings: pick(current),
         
        feedback: negativeFeedback(pick(current)),
        weekly: weekBuckets.map(({ from: weekFrom, to: weekTo, ratings }) => ({ from: weekFrom, to: weekTo, ...measure(ratings, { from: weekFrom, to: weekTo }) })),
        monthly: trendMonths.map((key) => ({ month: key, ...measure(byMonth.get(key), monthRange(key)) })),
         
        ...(weighted ? { drivers: [], antidrivers: [] } : productFactors(pick(current), reference)),
      };
    }),
  };
}
