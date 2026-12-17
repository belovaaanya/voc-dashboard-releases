 
import { normalizeLabel } from './labels.js';

const normalized = (value) => normalizeLabel(value, { yo: true });
 
const CASHBACK_TRIGGERS = new Set([
  'Подтверждение категорий кэшбека',  
  'Клиент подтвердил категории кэшбека (АБМ)',
].map(normalized));
const cache = new WeakMap();

 
export function isCashbackTrigger(key, reference) {
  return CASHBACK_TRIGGERS.has(normalized(key)) || CASHBACK_TRIGGERS.has(normalized(reference?.labels?.trigger?.[key]));
}

export function dashboardRows(rows, state, reference) {
   
  if (state.includeCashback !== false || state.weighted) return rows;
  const saved = cache.get(rows);
  if (saved && saved.reference === reference) return saved.rows;
   
  const verdicts = new Map();
  const excluded = (key) => {
    if (!verdicts.has(key)) verdicts.set(key, isCashbackTrigger(key, reference));
    return verdicts.get(key);
  };
  const filtered = rows.filter((row) => !(row.operations ?? []).some(excluded));
  cache.set(rows, { reference, rows: filtered });
   
  cache.set(filtered, { reference, rows: filtered });
  return filtered;
}
