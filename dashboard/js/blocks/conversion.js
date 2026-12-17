


import { EMPTY } from '../shell/block.js';
import { emptyValue } from '../components/empty-value.js';
import { element } from '../ui/dom.js';
import { flowHeights, funnelFlow, funnelLayout, funnelShare, funnelStep, isFineShare } from '../components/funnel-flow.js';
import { formatCount, monthName, plural } from '../core/format.js';
import { SURVEY_STEPS, audienceFor, conversionMonth, conversionScope, isWholeMonth, previousMonth, surveyConversion } from '../core/conversion.js';
import { DELTA_SHAPES, GROWTH, deltaNode } from './metric-card.js';

export const CONVERSION_TITLE = 'Конверсия опроса в оценку';

 
const AUDIENCE_STEPS = new Set(['mau', 'sent']);


const COLUMNS = [1, 1, 1, 1, 1];
 
const COMPACT_COLUMNS = [1.2, 1, 1];



export function beamNode(steps, compact, { base, id = 'conversion-beam', flat = false } = {}) {
  return funnelFlow(flowHeights(steps, base), compact ? COMPACT_COLUMNS : COLUMNS, { id, flat });
}



const changeShape = (change) => (change.fine ? DELTA_SHAPES.shareFine : DELTA_SHAPES.share);
const resultChange = (change) => change && deltaNode(change.value, {
  shape: changeShape(change), growth: GROWTH[change.growth], className: 'conversion__change',
});

 
function changeHint(label, change) {
  if (!change) return label;
  const shape = changeShape(change);
  return `${label}\nК прошлому месяцу: ${shape.format(shape.round(change.value))}, доля от MAU`;
}



const UNITS = { mau: ['пользователь', 'пользователя', 'пользователей'], sent: ['клиент', 'клиента', 'клиентов'] };
const RATINGS = ['оценка', 'оценки', 'оценок'];
 
const fineChange = (change, share) => change && { ...change, fine: isFineShare(share) || Math.abs(change.value) < 0.1 };
function stepNode({ key, label, short, count, share, change }, { result = false } = {}) {
  if (count === null) return funnelStep({ name: label, figure: [emptyValue('нет в выгрузке')], caption: short });
  const delta = fineChange(change, share);
  const lead = share === null ? emptyValue() : element('span', 'conversion__value', funnelShare(share));
  const outcome = result ? resultChange(delta) : null;
   
  const amount = element('span', 'conversion__count');
  amount.append(
    element('span', 'visually-hidden', ', '),
    formatCount(count),
    element('span', 'visually-hidden', ` ${plural(count, UNITS[key] ?? RATINGS)}${outcome ? ', ' : ''}`),
  );
  return funnelStep({
    name: label,
    title: changeHint(label, share === null ? null : delta),
    figure: [lead, amount, outcome].filter(Boolean),
    caption: short,
  });
}

 
export function conversionNote(month, shifted = false) {
  if (!month?.from) return 'от MAU';
  return shifted ? `за ${monthName(month.from)} — последний полный месяц, от MAU` : `от MAU за ${monthName(month.from)}`;
}



export const PENDING = { title: 'Данные в процессе сбора', detail: 'Подключаем MAU и рассылки опроса' };
 
const PENDING_SHAPE = [1, 0.4, 0.03, 0.015, 0.015];
const PENDING_COMPACT_SHAPE = [1, 0.03, 0.015];

function pendingNode(compact) {
  const steps = SURVEY_STEPS.filter(({ key }) => !compact || !AUDIENCE_STEPS.has(key));
   
  const note = element('p', 'conversion__pending', PENDING.title);
  note.setAttribute('role', 'status');
  note.title = PENDING.detail;
  note.append(element('span', 'visually-hidden', `. ${PENDING.detail}`));
  const shape = compact ? PENDING_COMPACT_SHAPE : PENDING_SHAPE;
   
  const layout = funnelLayout({
    flow: beamNode(steps.map((step, index) => ({ ...step, count: shape[index] })), compact, { id: 'conversion-pending-beam', flat: true }),
    steps: steps.map(({ short }) => funnelStep({ figure: [element('span', 'conversion__bar')], caption: short })),
    className: `conversion${compact ? ' conversion--compact' : ''} conversion--pending`,
    decorative: true,
  });
  layout.append(note);
  return layout;
}

 
export const CONVERSION_STATES = {
  month: 'В выгрузке нет полного месяца для конверсии',
  filters: 'Конверсия считается для всего канала или одного сегмента — снимите фильтры по триггеру, ОС и другим',
  segments: 'Конверсия считается для всего канала или одного сегмента',
  cashback: 'Конверсия считается по всем оценкам канала — включите «С кэшбеком»',
  audience: 'Нет данных о MAU и рассылке опроса за месяц',
};

 
export function conversionBlocker({ state, audience }, month) {
  if (!month) return 'month';
  const scope = conversionScope(state?.filters, state);
  if (scope.reason) return scope.reason;
  if (!audienceFor(audience, { channel: state?.channel, segment: scope.segment, month: month.from.slice(0, 7) })) return 'audience';
  return null;
}



function previousMonthBase({ rows, select, audience, state }, month, segment) {
  const before = previousMonth(month);
  if (!select || !isWholeMonth(before, rows)) return {};
  const previousAudience = audienceFor(audience, { channel: state.channel, segment, month: before.from.slice(0, 7) });
  return previousAudience ? { previous: select({ from: before.from, to: before.to }).rows, previousAudience } : {};
}



export function renderConversion(block, context) {
  const { slice, period, rows, state, select, audience: sheet, compact = false } = context;
  block.setTitle?.(CONVERSION_TITLE);
  

  const chosen = conversionMonth(period, rows);
   
  const resolved = chosen && (!chosen.shifted || select) ? chosen : null;
  const pending = !context.audience?.length;
  block.element?.classList.toggle('card--conversion-pending', pending);
  if (pending) {
    block.setHead();
    block.setContent(pendingNode(compact));
    return;
  }
   
  block.setHead({ note: conversionNote(resolved?.month, resolved?.shifted) });
  const blocker = conversionBlocker(context, resolved?.month);
  if (blocker) {
    block.setState(EMPTY, CONVERSION_STATES[blocker]);
    return;
  }
  const { month, shifted } = resolved;
  const { segment } = conversionScope(state.filters, state);
  const audience = audienceFor(sheet, { channel: state.channel, segment, month: month.from.slice(0, 7) });
  const ratings = shifted ? select({ from: month.from, to: month.to }).rows : slice;
  const all = surveyConversion(ratings, audience, previousMonthBase(context, month, segment));
   
  const narrow = compact;
  const shown = narrow ? all.filter(({ key }) => !AUDIENCE_STEPS.has(key)) : all;
  block.setContent(funnelLayout({
    flow: beamNode(shown, narrow, { base: all[0].count }),
    steps: shown.map((step, index) => stepNode(step, { result: index === shown.length - 1 })),
    className: narrow ? 'conversion conversion--compact' : 'conversion',
  }));
}
