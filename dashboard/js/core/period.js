


import { addDays, dayCount, earliestDate, isoDate, parseIso } from './dates.js';

export const PRESETS = [
  'month',
  'previous-month',
  'quarter',
  'previous-quarter',
  'half-year',
  'calendar-year',
  'days-365',
  'years-5',
   
  'days-7',
  'days-30',
  'previous-week',
  'previous-month-2',
  'previous-quarter-2',
];

 
const ROLLING_DAYS = { 'days-7': 7, 'days-30': 30, 'days-365': 365 };

 
const CALENDAR_BOUNDS = {
  month: (year, month) => [[year, month, 1], [year, month + 1, 0]],
   
  'previous-month': (year, month) => [[year, month - 1, 1], [year, month, 0]],
  quarter: (year, month) => [[year, month - (month % 3), 1], [year, month - (month % 3) + 3, 0]],
  'previous-quarter': (year, month) => [[year, month - (month % 3) - 3, 1], [year, month - (month % 3), 0]],
  'previous-month-2': (year, month) => [[year, month - 2, 1], [year, month - 1, 0]],
  'previous-quarter-2': (year, month) => [[year, month - (month % 3) - 6, 1], [year, month - (month % 3) - 3, 0]],
  'half-year': (year, month) =>
    month < 6 ? [[year, 0, 1], [year, 6, 0]] : [[year, 6, 1], [year, 12, 0]],
  'calendar-year': (year) => [[year, 0, 1], [year, 12, 0]],
  'years-5': (year) => [[year - 4, 0, 1], [year, 12, 0]],
};



const CALENDAR_STEP = {
  month: { months: 1 },
  'previous-month': { months: 1 },
  quarter: { months: 3 },
  'previous-quarter': { months: 3 },
  'previous-month-2': { months: 1 },
  'previous-quarter-2': { months: 3 },
  'half-year': { months: 6 },
  'calendar-year': { months: 12 },
  'years-5': { months: 12 },
};

 
export function calendarRange(preset, date) {
  const bounds = CALENDAR_BOUNDS[preset];
  if (!bounds) throw new Error(`Неизвестный preset периода: ${preset}`);
  const day = parseIso(date);
  const [start, end] = bounds(day.getUTCFullYear(), day.getUTCMonth()).map(fromParts);
  return { from: isoDate(start), to: isoDate(end) };
}

 
function previousWeek(today) {
  const day = parseIso(today);
  const sunday = addDays(day, -(day.getUTCDay() % 7));
  return { from: isoDate(addDays(sunday, -6)), to: isoDate(sunday) };
}

export function resolvePreset(preset, today) {
  if (preset === 'previous-week') return { preset, ...previousWeek(today), complete: true };
  const rollingDays = ROLLING_DAYS[preset];
  if (rollingDays) {
    return {
      preset,
      from: isoDate(addDays(parseIso(today), 1 - rollingDays)),
      to: normalize(today),
      complete: true,
    };
  }

  const { from, to } = calendarRange(preset, today);
  const complete = today >= to;

  return { preset, from, to: complete ? to : today, complete };
}

export function customPeriod(from, to) {
  const start = normalize(from);
  const end = normalize(to);
  if (start > end) throw new Error(`Диапазон вывернут: ${from} … ${to}`);

  return { preset: 'custom', from: start, to: end, complete: true };
}



export function previousPeriod(period) {
  const step = CALENDAR_STEP[period.preset];
  if (!step) return precedingRange(period);

   
  return { preset: period.preset, ...shiftCalendarBlock(period.preset, period.from, step.months), complete: true };
}

function precedingRange(period) {
  const to = addDays(parseIso(period.from), -1);
  return {
    preset: period.preset,
    from: isoDate(addDays(to, 1 - dayCount(period))),
    to: isoDate(to),
    complete: true,
  };
}

const BLOCK_OF = { 'previous-month': 'month', 'previous-quarter': 'quarter', 'previous-month-2': 'month', 'previous-quarter-2': 'quarter' };

function shiftCalendarBlock(preset, from, months) {
  const start = parseIso(from);
  const shifted = fromParts([
    start.getUTCFullYear(),
    start.getUTCMonth() - months,
    1,
  ]);
   
  const [previousStart, previousEnd] = CALENDAR_BOUNDS[BLOCK_OF[preset] ?? preset](
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
  ).map(fromParts);

  return { from: isoDate(previousStart), to: isoDate(previousEnd) };
}

function fromParts([year, month, day]) {
  return new Date(Date.UTC(year, month, day));
}

function normalize(value) {
  return isoDate(parseIso(value));
}



export function defaultPeriod({ to, current } = {}) {
  const period = resolvePreset('month', to);
  if (current && period.from.slice(0, 7) !== current) {
    throw new Error(`Манифест противоречив: period.current ${current}, последняя оценка ${to}`);
  }
  return period;
}





export function metricsBase(period, rows) {
  if (!period || !rows?.some(({ appeal_date: date }) => date >= period.from && date <= period.to)) return null;
  return comparedPeriod(period, rows);
}



export function equalDaysPeriod(period, previous, dataFrom = null) {
  if (!period || !previous) return null;
  const end = period.complete === false
    ? isoDate(addDays(parseIso(previous.from), dayCount(period) - 1))
    : previous.to;
  const range = { ...previous, to: end < previous.to ? end : previous.to };
  return dataFrom && range.from < dataFrom ? null : range;
}

export function comparedPeriod(period, rows) {
  if (!period || !rows?.length) return period;
  const first = earliestDate(rows);
  return first && period.from < first && first <= period.to ? { ...period, from: first } : period;
}
