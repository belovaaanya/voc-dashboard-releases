


import { EMPTY } from '../shell/block.js';
import { appendAll, element } from '../ui/dom.js';
import { formatVoc } from '../core/format.js';
import { voc, vocDelta } from '../core/metrics.js';
import { withFilter } from '../state/url-state.js';
import { planFor, planStatus } from '../core/plan.js';
import { badgeNode, hoverThrough, countGroupNode, setPlanGlow, statusGlow, trendTone, forecastNode, leadNode, metaRowNode, pairNode, sufficiencyNode, trendNode } from './metric-card.js';
import { sharedTrendDomain, trendDirection, trendStep, trendSteps, trendValues } from '../core/segment-trend.js';
import { sampleSufficiency } from '../core/sufficiency.js';

const SEGMENT = 'segment';

 
let refocusCode = null;



function trendSeries({ state, select }, segment, steps) {
  const filters = withFilter(state.filters, SEGMENT, [segment]);
  const history = select({ filters, from: steps[0].from, to: steps.at(-1).to }).rows;
  const { from, to } = steps.at(-1);
  const last = history.filter(({ appeal_date: date }) => date >= from && date <= to);
  return {
    values: trendValues(history, steps),
    sufficient: sampleSufficiency(select({ filters }).rows).sufficient,
    lastSufficient: last.length === 0 || sampleSufficiency(last).sufficient,
  };
}

 
export function vocSegment(index) {
  return (block, context) => render(block, context, index);
}

function render(block, context, index) {
  const { segments, state, label, select, setState } = context;
  const code = segments[index];

  block.setHead();
   
  setPlanGlow(block, null);
  if (!code) {
    block.setState(EMPTY, 'Сегмента нет в выгрузке.');
    return;
  }

  block.setTitle(`VOC ${code}`, label(SEGMENT, code));

  const { rows, previous } = select({ filters: withFilter(state.filters, SEGMENT, [code]) });
  if (rows.length === 0) {
    block.setState(EMPTY);
    return;
  }

  const delta = vocDelta(rows, previous);
  const plan = planFor(context.reference?.plan, { channel: state.channel, from: context.period?.from, to: context.period?.to });
   
  const planBadge = badgeNode(voc(rows), plan);
  block.setHead({ note: planBadge });
  setPlanGlow(block, statusGlow(voc(rows), plan, rows), planStatus(voc(rows), plan));

   
  const chosen = state.filters?.[SEGMENT] ?? [];
  const selected = chosen.length === 1 && chosen[0] === code;

  const toggle = element('button', 'metric metric--segment metric__toggle');
  toggle.type = 'button';
  toggle.setAttribute('aria-pressed', String(selected));
   
  const segmentName = label(SEGMENT, code) === code ? code : `${code} — ${label(SEGMENT, code)}`;
  toggle.setAttribute(
    'aria-label',
    selected ? `Снять фильтр по сегменту ${segmentName}` : `Отфильтровать дашборд по сегменту ${segmentName}`,
  );
   
  hoverThrough(toggle, planBadge);
  toggle.addEventListener('click', () => {
    refocusCode = document.activeElement === toggle ? code : null;
    setState({
      ...state,
      filters: withFilter(state.filters, SEGMENT, selected ? [] : [code]),
    });
  });

   
  const warning = sufficiencyNode(rows);
   
  const forecast = forecastNode(rows.length, previous?.length, context.period);
  

  const steps = context.analyst ? trendSteps(context.period) : [];
   
  const series = steps.length ? segments.map((segment) => (segment ? trendSeries(context, segment, steps) : null)) : [];
  const values = series[index]?.values ?? [];
  const domain = sharedTrendDomain(series.filter(Boolean));
   
  const tone = trendTone(rows, { status: planStatus(voc(rows), plan), direction: trendDirection(values) });
  const trend = steps.length ? trendNode(values, steps, trendStep(context.period), { tone, domain, lastSufficient: series[index]?.lastSufficient ?? true }) : null;
   
  if (trend) toggle.classList.add('metric--with-trend');
   
  const sizerBadge = trend ? badgeNode(voc(rows), plan) : null;
  if (sizerBadge) {
    const sizer = element('span', 'metric__trend-sizer');
    sizer.setAttribute('aria-hidden', 'true');
    sizer.append(sizerBadge);
    trend.append(sizer);
  }
  appendAll(toggle, pairNode(formatVoc(voc(rows)), leadNode(delta, { strong: true }), undefined, { hint: forecast }), metaRowNode(countGroupNode(rows.length, previous?.length, context.period, { warning, unfinishedDelta: false })), trend);
   
  if (forecast) toggle.setAttribute('aria-label', `${toggle.getAttribute('aria-label')}. Период не закончен: ${forecast.dataset.forecast.toLowerCase()}`);
  if (warning) toggle.setAttribute('aria-label', `${toggle.getAttribute('aria-label')}. Мало оценок: ${warning.dataset.threshold.toLowerCase()}`);

  block.setContent(toggle);
  if (refocusCode === code) {
    refocusCode = null;
    toggle.focus();
  }
}
