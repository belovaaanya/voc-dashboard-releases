


import { earliestDate, isoDate, latestDate, parseIso } from './dates.js';

 
const NEGATIVE_MAX = 3;

export const SURVEY_STEPS = [
  { key: 'mau', label: 'MAU канала за месяц', short: 'MAU' },
  { key: 'sent', label: 'Получили опрос', short: 'Опрос' },
  { key: 'rated', label: 'Поставили оценку', short: 'Оценки' },
  { key: 'negative', label: 'Сниженные оценки 1–3', short: '1–3' },
  { key: 'feedback', label: 'С комментарием или обзвоном', short: 'С ОС' },
];



export function isWholeMonth(period, rows = null) {
  if (!period?.from || !period?.to || period.complete === false) return false;
  if (rows && (!rows.length || earliestDate(rows) > period.from || latestDate(rows) < period.to)) return false;
  if (!period.from.endsWith('-01') || period.from.slice(0, 7) !== period.to.slice(0, 7)) return false;
  const start = parseIso(period.from);
  const last = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0));
  return isoDate(last) === period.to;
}



const CHANGE = {
  sent: { kind: 'share', growth: 'good' },
  rated: { kind: 'share', growth: 'good' },
  negative: { kind: 'share', growth: 'bad' },
  feedback: { kind: 'share', growth: 'good' },
};



export function previousMonth(period) {
  const start = parseIso(period.from);
  const from = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - 1, 1));
  const to = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 0));
  return { preset: 'custom', from: isoDate(from), to: isoDate(to), complete: true };
}



export function conversionMonth(period, rows = null) {
  if (!period?.from || !period?.to) return null;
  if (isWholeMonth(period, rows)) return { month: period, shifted: false };
  const end = parseIso(period.to);
  for (let back = 0; back <= 1; back += 1) {
    const from = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - back, 1));
    const to = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - back + 1, 0));
    const month = { preset: 'custom', from: isoDate(from), to: isoDate(to), complete: true };
    if (month.to <= period.to && isWholeMonth(month, rows)) return { month, shifted: true };
  }
  return null;
}

 
const SCOPE_FILTERS_ALLOWED = new Set(['segment']);



export function conversionScope(filters = {}, { includeCashback = true, weighted = false } = {}) {
   
  if (includeCashback === false && !weighted) return { reason: 'cashback' };
  const narrowed = Object.entries(filters ?? {}).filter(([key, values]) => !SCOPE_FILTERS_ALLOWED.has(key) && values?.length);
  if (narrowed.length) return { reason: 'filters' };
  const segments = filters?.segment ?? [];
  if (segments.length > 1) return { reason: 'segments' };
  return { segment: segments[0] ?? null };
}



export function audienceFor(audience, { channel, segment = null, month }) {
  const row = (audience ?? []).find((item) => item.channel === channel && (item.segment ?? null) === segment && item.month === month);
  return Number.isFinite(row?.mau) && row.mau > 0 ? row : null;
}

function counted(ratings, audience) {
  const negative = ratings.filter(({ mark }) => mark >= 1 && mark <= NEGATIVE_MAX);
  return {
    mau: audience.mau,
    sent: Number.isFinite(audience.surveyed) ? audience.surveyed : null,
    rated: ratings.length,
    negative: negative.length,
     
    feedback: negative.some(({ has_feedback: feedback }) => typeof feedback !== 'boolean')
      ? null
      : negative.filter(({ has_feedback: feedback }) => feedback === true).length,
  };
}

const shareOf = (count, mau) => (count === null ? null : (count * 100) / mau);



export function surveyConversion(ratings, audience, { previous = null, previousAudience = null } = {}) {
  const counts = counted(ratings, audience);
  const before = previous && previousAudience ? counted(previous, previousAudience) : null;
  return SURVEY_STEPS.map((step) => {
    const count = counts[step.key];
    const share = shareOf(count, counts.mau);
    const rule = CHANGE[step.key];
    const previousShare = before ? shareOf(before[step.key], before.mau) : null;
    const change = rule && share !== null && previousShare !== null ? { kind: rule.kind, value: share - previousShare, growth: rule.growth } : null;
    return { ...step, count, share, change };
  });
}
