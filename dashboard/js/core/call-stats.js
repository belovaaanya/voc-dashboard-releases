


import { isoDate, parseIso } from './dates.js';
import { isNoReasonExpertise, normalizeExpertise, validateVerbatim } from './verbatim.js';

 
const NEGATIVE_MAX = 3;

 
export const CALL_COLUMNS = [
  { key: 'rated', label: 'Оценки', full: 'все оценки среза' },
  { key: 'negative', label: '1–3', full: 'сниженные оценки' },
  { key: 'attempts', label: 'Попытки звонка', full: 'сниженные оценки с экспертизой; поля «звонок» в выгрузке нет — попытка определяется по экспертизе' },
  { key: 'attemptShare', label: 'Попытки от 1–3', share: { part: 'attempts', of: 'negative' } },
  { key: 'success', label: 'Успешные звонки', full: 'экспертиза с установленной причиной снижения' },
  { key: 'successShare', label: 'Успешные от попыток', share: { part: 'success', of: 'attempts' } },
  { key: 'failed', label: 'Недозвон или отказ', full: 'экспертиза «выявить / выяснить причину снижения не удалось»: недозвон и отказ этой фразой не различить' },
];

 
export function callOutcome(expertise) {
  const text = normalizeExpertise(expertise);
  if (!text) return null;
  return isNoReasonExpertise(text) ? 'failed' : 'success';
}

const monthEnd = (from) => {
  const start = parseIso(from);
  return isoDate(new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)));
};



export function periodMonths(period, data = period) {
  const first = data.from && data.from > period.from ? data.from : period.from;
  const last = data.to && data.to < period.to ? data.to : period.to;
  const months = [];
  for (let start = `${first.slice(0, 7)}-01`; start <= last; start = isoDate(new Date(Date.UTC(Number(start.slice(0, 4)), Number(start.slice(5, 7)), 1)))) {
    const end = monthEnd(start);
    const range = { month: start.slice(0, 7), from: start < first ? first : start, to: end > last ? last : end };
    months.push({ ...range, partial: range.from !== start || range.to !== end });
  }
  return months;
}

const shareOf = (part, whole) => (whole > 0 ? (part * 100) / whole : null);

function counted(rows, items) {
  const counts = { rated: rows.length, negative: 0, attempts: 0, success: 0, failed: 0 };
  for (const row of rows) {
    if (!(row.mark >= 1 && row.mark <= NEGATIVE_MAX)) continue;
    counts.negative += 1;
    const outcome = callOutcome(items[row.voc_ccode]?.oslk_expertise_name);
    if (!outcome) continue;
    counts.attempts += 1;
    counts[outcome] += 1;
  }
  for (const column of CALL_COLUMNS) {
    if (column.share) counts[column.key] = shareOf(counts[column.share.part], counts[column.share.of]);
  }
  return counts;
}



export function callStats(rows, verbatim, period, data = period) {
  const items = validateVerbatim(verbatim);
  const months = periodMonths(period, data).map((month) => ({
    ...month,
    ...counted(rows.filter((row) => row.appeal_date >= month.from && row.appeal_date <= month.to), items),
  }));
  const inside = rows.filter((row) => row.appeal_date >= period.from && row.appeal_date <= period.to);
  return { months, total: counted(inside, items) };
}

 
export function defaultCallMonth(months) {
  const whole = months.filter((month) => month.to === monthEnd(`${month.month}-01`));
  return (whole.at(-1) ?? months.at(-1))?.month ?? null;
}



export function callFunnel(month) {
  const base = month.rated;
  const step = (key, count, previous, of) => ({ key, count, share: shareOf(count, base), step: previous === null ? null : { share: shareOf(count, previous), of } });
  const steps = [
    step('rated', month.rated, null),
    step('negative', month.negative, null),
    step('attempts', month.attempts, month.negative, '1–3'),
    step('success', month.success, month.attempts, 'попыток'),
  ];
  return { steps, branch: step('failed', month.failed, month.attempts, 'попыток') };
}
