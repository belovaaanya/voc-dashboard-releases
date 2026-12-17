


import { anomalyWindow, isWorkdayNotHoliday } from '../core/anomalies.js';
import { earliestDate } from '../core/dates.js';

 
export function focusedContext(context) {
  const focus = context.state.focus;
  if (!focus) return context;
  const day = context.select({ from: focus, to: focus });
   
  const { from, to } = anomalyWindow(focus, undefined, isWorkdayNotHoliday);
  const start = earliestDate(context.rows);
  const baseline = start > to ? null : context.select({ from: from < start ? start : from, to });
  return {
    ...context,
    slice: day.rows,
    previousSlice: baseline?.rows.filter((row) => isWorkdayNotHoliday(row.appeal_date)) ?? [],
    period: day.period,
    previousPeriod: baseline?.period ?? null,
  };
}
