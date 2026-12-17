


import { dayCount } from './dates.js';
import { calendarRange, previousPeriod } from './period.js';

 
export const FORECAST_PRESETS = ['month', 'quarter'];



export function ratingsForecast(count, period, previousCount = null) {
  if (!period?.from || !period?.to || period.complete !== false || !FORECAST_PRESETS.includes(period.preset)) return null;
  const full = calendarRange(period.preset, period.from);
  const elapsed = dayCount(period);
  const total = dayCount(full);
  if (elapsed < 1 || elapsed >= total) return null;
  const forecast = (count / elapsed) * total;
  return {
    forecast,
    change: previousCount ? forecast - previousCount : null,
    elapsed,
    total,
    unit: period.preset,
    previous: previousPeriod(period),
  };
}
