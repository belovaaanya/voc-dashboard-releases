 
import {
  ANOMALY_TRACKS, BELOW, VOC_METRIC, MIN_EVENT_RATINGS,
  detectAnomalies, distinctAnomalies, isWorkdayNotHoliday, measureEvents, sampledSeries, workingDays,
} from './anomalies.js';
import { earliestDate, latestDate, shiftDay } from './dates.js';
import { ignoredCauseKey } from './analytical-causes.js';
import { breakdown, UNLABELLED } from './breakdown.js';
import { ANOMALY_EVENT, SUSTAINED_EVENT, collapseSeries, sortEvents } from './calendar.js';
import { CRITICAL_DROP_MIN_WINDOW_RATINGS, dropVerdictsAcross, hasDropWindow } from './critical-drop.js';
import { CRITICAL, NEGATIVE, describeAnomaly } from './insights.js';
import { createLabels } from './labels.js';
import { planFor, BELOW_PLAN } from './plan.js';

const VOC_TRACKS = ANOMALY_TRACKS.filter(({ metric }) => metric === VOC_METRIC);


export const PLAN_DROP_DIMENSIONS = ['channel'];
const STATISTICAL_TRACKS = VOC_TRACKS.filter(({ dimension }) => !PLAN_DROP_DIMENSIONS.includes(dimension));
 
export const PLAN_DROP_GAP = 0.05;
export const PLAN_DROP_MIN_RATINGS = CRITICAL_DROP_MIN_WINDOW_RATINGS;
export const INCIDENT_MIN_DAYS = 3;
export const INCIDENT_PLAN_GAP = 0.05;
export const INCIDENT_TOP_TRIGGERS = 15;


export const INCIDENT_MIN_DAY_RATINGS = 5;
export const INCIDENT_MIN_RATINGS = CRITICAL_DROP_MIN_WINDOW_RATINGS;



const isCalendarWorkday = isWorkdayNotHoliday;



export function calendarAnomalies({ rows, reference, period, channel, filters = {}, dataEnd = latestDate(rows), minimumRatings = MIN_EVENT_RATINGS }) {
  if (!rows.length) return [];
  const historyPeriod = { from: earliestDate(rows), to: period.to };
  const detect = (includeWeekends) => measureEvents({
    anomalies: distinctAnomalies(detectAnomalies({
      rows, reference, period: historyPeriod, channel, filters, dataEnd, tracks: STATISTICAL_TRACKS, includeWeekends,
      verdictsOf: dropVerdictsAcross, holidaysAsRest: true,
    })).filter(({ date, direction }) => direction === BELOW && isCalendarWorkday(date) !== includeWeekends),
    rows, period, reference, minimumRatings, holidaysAsRest: true,
  }).map((anomaly) => ({ ...describeAnomaly(anomaly), calendar: true, windowKind: includeWeekends ? 'calendar' : 'working' }));
  const weekdays = collapseSeries(detect(false), period, isCalendarWorkday);
   
  const weekends = detect(true).filter(({ date }) => date >= period.from).map((anomaly) => ({
    ...anomaly, kind: ANOMALY_EVENT, from: anomaly.date, days: [anomaly.date], streak: 1,
    belowPlanDays: anomaly.planStatus === BELOW_PLAN ? 1 : 0, startsBeforePeriod: false,
  }));
  return sortEvents([...weekdays, ...weekends]);
}



export function detectPlanDrops({ rows, reference, period, channel, dataEnd = latestDate(rows) }) {
  if (!rows.length || !channel) return [];
  const end = dataEnd && dataEnd < period.to ? dataEnd : period.to;
  const byDay = new Map();
  for (const row of rows) {
    if (row.appeal_date > end) continue;
    if (!byDay.has(row.appeal_date)) byDay.set(row.appeal_date, []);
    byDay.get(row.appeal_date).push(row);
  }
  const events = [];
  let run = [];
  const flush = () => {
    if (run.length && run.at(-1).date >= period.from) events.push(planDropSeries(run, channel, period));
    run = [];
  };
  for (const date of [...byDay.keys()].sort()) {
    const plan = planFor(reference?.plan, { channel, from: date, to: date });
    const [group] = breakdown(byDay.get(date), (row) => [row.channel]).filter(({ key }) => key !== UNLABELLED);
    if (!plan || !group || group.mentions < PLAN_DROP_MIN_RATINGS || group.voc === null) continue;
    const gap = plan.min - group.voc;
    if (gap >= PLAN_DROP_GAP - 1e-9) run.push({ date, group, plan, gap });
    else flush();
  }
  flush();
  return sortEvents(events);
}

function planDropSeries(run, channel, period) {
  const first = run[0].date;
  const last = run.at(-1);
  const lowest = run.reduce((low, day) => (day.group.voc < low.group.voc ? day : low));
  const ratings = run.reduce((sum, { group }) => sum + group.mentions, 0);
   
  const days = [];
  for (let date = first; date <= last.date; date = shiftDay(date, 1)) days.push(date);
  return {
    kind: ANOMALY_EVENT, rule: 'plan', calendar: true, channel, metric: VOC_METRIC, dimension: 'channel', key: lowest.group.key,
    direction: BELOW, date: last.date, from: first, days, streak: run.length, startsBeforePeriod: first < period.from,
    value: lowest.group.voc, dayVoc: lowest.group.voc, ratings, plan: lowest.plan, planStatus: BELOW_PLAN,
    planGap: lowest.gap, delta: -lowest.gap, belowPlanDays: run.length, tone: NEGATIVE, severity: CRITICAL,
    seriesRatings: ratings, seriesDays: run.map(({ date }) => date),
    seriesByDay: run.map(({ date, group, gap }) => ({ date, ratings: group.mentions, voc: group.voc, gap })),
  };
}



export function hasEvaluatedSlice({ rows, reference, period, day = null, dataEnd = latestDate(rows) }) {
  if (!rows.length) return false;
  const end = dataEnd < period.to ? dataEnd : period.to;
  return [false, true].some((includeWeekends) => {
    const { days, series } = sampledSeries({ rows, reference, end, tracks: STATISTICAL_TRACKS, includeWeekends, holidaysAsRest: true });
    const inPeriod = days.flatMap((date, index) => (date >= period.from && (day === null || date === day) && isCalendarWorkday(date) !== includeWeekends ? [index] : []));
    return series.some((samples) => inPeriod.some((index) => hasDropWindow(samples, index)));
  });
}



 
const topCache = new WeakMap();

export function topTriggers(allRows, channel, reference) {
  if (!topCache.has(allRows)) topCache.set(allRows, new Map());
  const byChannel = topCache.get(allRows);
  const cached = byChannel.get(channel ?? null);
  if (cached?.reference === reference) return cached.ranked;
  const label = createLabels(reference);
  const ranked = breakdown(allRows.filter((row) => !channel || row.channel === channel), (row) => row.operations ?? [])
    .filter(({ key }) => key !== UNLABELLED && !ignoredCauseKey('trigger', key, label))
    .sort((a, b) => b.mentions - a.mentions || String(a.key).localeCompare(String(b.key), 'ru'))
    .slice(0, INCIDENT_TOP_TRIGGERS);
  byChannel.set(channel ?? null, { reference, ranked });
  return ranked;
}

 
export function detectIncidents({
  rows, allRows = rows, reference, period, channel, dataEnd = latestDate(rows),
  minDayRatings = INCIDENT_MIN_DAY_RATINGS, minRatings = INCIDENT_MIN_RATINGS,
}) {
  if (!rows.length) return [];
  const project = (row) => row.operations ?? [];
  const ranked = topTriggers(allRows, channel, reference);
  const end = dataEnd < period.to ? dataEnd : period.to;
   
  const days = workingDays(earliestDate(rows), end).filter(isCalendarWorkday);
  const byDay = new Map(days.map((date) => [date, []]));
  for (const row of rows) byDay.get(row.appeal_date)?.push(row);
  const groups = new Map(days.map((date) => [date, new Map(breakdown(byDay.get(date), project).map((group) => [group.key, group]))]));
  const plans = new Map(days.map((date) => [date, planFor(reference?.plan, { channel, from: date, to: date })]));
  const events = [];
  for (const { key, mentions: totalRatings } of ranked) {
    let run = [];
    const flush = () => {
      const seriesRatings = run.reduce((sum, { group }) => sum + group.mentions, 0);
      if (run.length >= INCIDENT_MIN_DAYS && seriesRatings >= minRatings && run.at(-1).date >= period.from) {
        const last = run.at(-1);
         
        const weighted = (value) => run.reduce((sum, item) => sum + value(item) * item.group.mentions, 0) / seriesRatings;
        events.push({
          kind: SUSTAINED_EVENT, channel, dimension: 'trigger', key, metric: VOC_METRIC, direction: BELOW,
          from: run[0].date, date: last.date, days: run.map(({ date }) => date), streak: run.length,
          startsBeforePeriod: run[0].date < period.from, totalRatings,
          value: last.group.voc, dayVoc: last.group.voc, ratings: last.group.mentions,
          plan: last.plan, planStatus: BELOW_PLAN, planGap: last.plan.min - last.group.voc,
          seriesRatings, seriesVoc: weighted(({ group }) => group.voc),
          seriesGap: weighted(({ group, plan }) => plan.min - group.voc),
           
          seriesByDay: run.map(({ date, group, plan }) => ({ date, ratings: group.mentions, voc: group.voc, gap: plan.min - group.voc })),
          tone: NEGATIVE, severity: CRITICAL,
        });
      }
      run = [];
    };
    for (const date of days) {
      const group = groups.get(date).get(key);
      const plan = plans.get(date);
      if (group && plan && group.mentions >= minDayRatings && plan.min - group.voc > INCIDENT_PLAN_GAP + 1e-9) run.push({ date, group, plan });
      else flush();
    }
    flush();
  }
  return sortEvents(events, 'duration');
}
