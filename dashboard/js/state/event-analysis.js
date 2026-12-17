 
import { MIN_EVENT_RATINGS, detectAnomalies, distinctAnomalies, measureEvents } from '../core/anomalies.js';
import { earliestDate, latestDate } from '../core/dates.js';
import { calendarAnomalies, detectIncidents, detectPlanDrops } from '../core/calendar-analysis.js';
import { detectLongDeclines } from '../core/calendar-decline.js';
import { channelEvents, detectNewSlices, detectReleases } from '../core/calendar.js';
import { detectDataLoss } from '../core/data-loss.js';
import { selectionDays } from './chart-selection.js';
import { attachAgentAnswers, describeAnomaly } from '../core/insights.js';
import { recentCache } from '../core/recent.js';

const analysisCache = recentCache();
const calendarCache = recentCache();

export const hasFilters = (filters) => Object.values(filters ?? {}).some((values) => values?.length);
 
export const isNarrowed = (state) => Boolean(state?.roleFocus) || hasFilters(state?.filters);

 
export function historyOf(context) {
  const from = earliestDate(context.rows);
  if (!from || from > context.period.to) return [];
  return context.select({ from, to: context.period.to }).rows;
}

 
const minimumOf = (context) => context.minimumEventRatings ?? MIN_EVENT_RATINGS;
const sameReference = (reference) => (cached) => cached.reference === reference;

function analysisKey({ state, period, ...context }) {
  return JSON.stringify([state.channel, state.filters ?? {}, period.from, period.to, minimumOf(context)]);
}

function calendarKey({ state, period, ...context }) {
  return JSON.stringify([state.channel, state.filters ?? {}, period.from, period.to, minimumOf(context)]);
}

 
export function insightsReady(context) {
  return analysisCache.has(context.rows, analysisKey(context), sameReference(context.reference));
}

 
export function calendarReady(context) {
  if (!(context.allRoles ?? context.rows).length) return true;
  const calendar = eventSelectionContext(context);
  return calendarCache.has(calendar.rows, calendarKey(calendar), sameReference(calendar.reference));
}

function analysisOf(context) {
  const { rows, state, period, reference } = context;
  const minimumRatings = minimumOf(context);
  return analysisCache(rows, analysisKey(context), () => {
    const history = historyOf(context);
    const dataEnd = latestDate(rows);
     
    const insights = measureEvents({
      anomalies: distinctAnomalies(detectAnomalies({ rows: history, reference, period, channel: state.channel, dataEnd, holidaysAsRest: true })),
      rows: history,
      period,
      reference,
      minimumRatings,
      holidaysAsRest: true,
    }).map(describeAnomaly);
    return {
      reference,
       
      insights: isNarrowed(state) ? insights : attachAgentAnswers(insights, reference?.insights, context.label),
    };
  }, sameReference(reference));
}

 
export function insightsOf(context) {
  return analysisOf(context).insights;
}

const EVENT_DETECTORS = [calendarAnomalies, detectPlanDrops, (params) => channelEvents(params.reference, params), detectReleases, detectDataLoss,
  detectIncidents, detectLongDeclines, detectNewSlices];

 
function* eventSteps(context) {
  const { rows, state, period, reference } = context;
  const history = rows.length ? historyOf(context) : [];
   
  const allRows = context.allRoles ?? rows;
  const params = { rows: history, allRows, reference, period, channel: state.channel, filters: state.filters, dataEnd: latestDate(allRows), minimumRatings: minimumOf(context) };
  const events = [];
  for (const detect of EVENT_DETECTORS) {
    events.push(...detect(params));
    yield;
  }
  return { reference, events };
}

function finished(steps) {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

const keepEvents = (context, compute) => calendarCache(context.rows, calendarKey(context), compute, sameReference(context.reference));

 
export function calendarEventsOf(context) {
  return keepEvents(context, () => finished(eventSteps(context))).events;
}

 
export function* prepareCalendar(context) {
  if (calendarReady(context)) return;
  const calendar = eventSelectionContext(context);
  const result = yield* eventSteps(calendar);
  keepEvents(calendar, () => result);
}

 
export function eventSelectionContext(context) {
  const days = selectionDays(context.state);
  if (!days.length) return context;
  const from = days[0] < context.period.from ? days[0] : context.period.from;
  const to = days.at(-1) > context.period.to ? days.at(-1) : context.period.to;
  if (from === context.period.from && to === context.period.to) return context;
  const selected = context.select({ from, to });
  return { ...context, period: selected.period, slice: selected.rows };
}
