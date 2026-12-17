import { chartTimeline, keepTimelineFocus } from '../components/chart-timeline.js';
import { chartTooltip, showChartTooltip } from '../components/chart-tooltip.js';
import { observeStage } from '../components/stage-observer.js';
import { dateRange, selectionDays, toggleDays } from '../state/chart-selection.js';
import { areaPaths, chartDomain, planZoneStops, countAxis, curveSamples, damageAxis, gapPaths, hitColumns, labelOrder, linePaths, placeCards, placeLabels, plotPoints, xLabelIndices } from '../core/chart-geometry.js';
import { legendItem, legendList } from '../components/legend.js';
import { platformTabs } from '../components/platform-tabs.js';
import { segmented } from '../components/segmented.js';
import { PLAN_FILL_MID, planBandLayers } from '../components/sparkline.js';
import { periodScaleMemory, scaleTabs } from '../components/scale-tabs.js';
import { stateText } from '../components/status-panel.js';
import { statusDot } from '../components/status-dot.js';
import { tag } from '../components/tag.js';
import { eventText } from './insights.js';
import { accidentColor } from '../core/incident-events.js';
import { element, svgNode } from '../ui/dom.js';
import { formatCount, formatDate, formatDateRange, formatDayMonth, formatDayRange, formatDelta, formatInterval, formatMonth, formatNumber, formatRatings, formatVoc, plural } from '../core/format.js';
import { comparedPeriod } from '../core/period.js';
import { dynamicsSheets, exportFileName } from '../core/export.js';
import { downloadAction } from '../ui/download.js';
import { planFor } from '../core/plan.js';
import { VOC_21 } from '../core/voc-weighted.js';
import { roundDelta, roundVoc } from '../core/round.js';
import { SCALE_OPTIONS, buildTimeSeries, markPartial, openingScale, spansYears, wholeBucketRange, withDamage } from '../core/timeseries.js';
import { latestDate } from '../core/dates.js';
import { ANOMALY_EVENT, EVENT_LANES, INCIDENT_EVENT, RELEASE_EVENT, ROLLOUT_EVENT, SUSTAINED_EVENT, eventHint, eventLanes, majorEvents } from '../core/calendar.js';
import { calendarEventsOf, calendarReady } from '../state/event-analysis.js';

 
 
const MARGIN = { top: 26, right: 12, bottom: 28, left: 44 };
 
const AXIS_TITLE_Y = 8;
 
 
const POINT_RADIUS = 1.5;
 
const PLOT_BLEED = 7;
 
const ZONE_FADE = 16;
 
const BAND_FILL_GAP = 8;
 
const BAND_RADIUS_FALLBACK = 6;
 
const BAND_BLUR = 5;
const BAND_FADE = [0.12, 0.8];
const LABEL_OFFSET = POINT_RADIUS + 5;
const LABEL_GAP = 2;
const LINE_SAMPLE = 3;
 
const DATE_LABEL_WIDTH = { day: 30, year: 44 };
 
const PERIOD_LABEL_WIDTH = { day: 44, year: 58 };
 
const COUNT_CAPTION = 'Оценки';
const COUNT_CHAR_WIDTH = 7;
const COUNT_AXIS_GAP = 8;
 
const VOLUME_SHARE = 0.34;
 
const DAMAGE_SHARE = 0.8;
const DAMAGE_CAPTION = 'Урон';
const MODE_VOC = 'voc';
const MODE_DAMAGE = 'damage';
const MODE_OPTIONS = [{ value: MODE_VOC, label: 'Средний VOC' }, { value: MODE_DAMAGE, label: 'Урон' }];
 
const chartScale = periodScaleMemory();


const MAIN_SCALES = SCALE_OPTIONS.filter(({ value }) => value !== 'quarter');
const scaleFor = (period, analyst) => {
  const scale = chartScale.scaleFor(period, openingScale(period));
  return !analyst && scale === 'quarter' ? 'month' : scale;
};
let selectedMode = MODE_VOC;
 
const titleOf = (context) => (context.weighted ? 'Динамика VOC 2.1' : 'Динамика VOC');
const modeOf = (context) => (context.analyst ? selectedMode : MODE_VOC);
let chartSequence = 0;

function svgText(className, text, attributes) {
  const node = svgNode('text', className, attributes);
  node.textContent = text;
  return node;
}

function chartScaleTabs(block, context, scale) {
  return scaleTabs({
    label: context.setStep ? 'Шаг графика и ключевых срезов' : 'Масштаб графика',
    ...(context.analyst ? {} : { options: MAIN_SCALES }),
    selected: scale,
    onSelect: (value) => {
       
      if (context.setStep) return context.setStep(value);
      chartScale.choose(value, context.period);
      renderDynamics(block, context);
    },
  });
}

function expandAction(block, context) {
  const expanded = block.isExpanded();
  const setExpanded = (value) => {
    block.setExpanded(value, () => setExpanded(false));
    renderDynamics(block, context);
  };
   
  if (expanded) block.setExpanded(true, () => setExpanded(false));
  return {
    id: 'expand',
    label: expanded ? 'Свернуть график' : 'Развернуть график',
    icon: expanded ? 'collapse' : 'expand',
    onClick: () => setExpanded(!expanded),
  };
}

 
function shownSeries(ratings, period, scale, weighted) {
  const series = weighted
    ? buildTimeSeries(ratings, period, scale, (bucket, range) => weighted(bucket, range).voc).map((point) => ({ ...point, damage: null, vocWithFives: null }))
    : withDamage(buildTimeSeries(ratings, period, scale));
  return series.map((point) => ({
    ...point,
    voc: roundVoc(point.voc),
  }));
}

 
const COUNT_BARS = { caption: COUNT_CAPTION, share: VOLUME_SHARE, tone: 'volume', format: formatCount, value: ({ count }) => count };
const DAMAGE_BARS = { caption: DAMAGE_CAPTION, share: DAMAGE_SHARE, tone: 'damage', format: (tick) => formatDelta(tick ? -tick : 0), value: ({ damage }) => (damage === null ? 0 : -damage) };

const barsAxisWidth = (bars) => Math.max(bars.spec.caption.length, bars.spec.format(bars.axis.max).length) * COUNT_CHAR_WIDTH + COUNT_AXIS_GAP;



const LANE_HEIGHT = 10;
 
const LANE_GAP = 12;
const LANE_RADIUS = [2, 3, 4];
const laneRadius = (level) => LANE_RADIUS[level - 1];
const SIZE_HINT = {
  strength: { [ANOMALY_EVENT]: 'Размер — сила: вклад в VOC канала', [INCIDENT_EVENT]: 'Размер — сила: доля затронутых × длительность' },
  count: 'Размер — число событий',
};
const stripHeight = (lanes) => (lanes.length ? LANE_GAP + lanes.length * LANE_HEIGHT : 0);
 
const PRODUCT_LANE_KINDS = new Set([ANOMALY_EVENT, INCIDENT_EVENT, RELEASE_EVENT]);
const stripEvents = (events, analyst) => (analyst ? events : events.filter(({ kind }) => PRODUCT_LANE_KINDS.has(kind)));

function frameFor({ width, height }, bars, strip = 0, cards = 0) {
  const right = bars ? barsAxisWidth(bars) : MARGIN.right;
  return {
    width,
    height,
    strip,
    cards,
    plot: { x: MARGIN.left, y: MARGIN.top + cards, width: width - MARGIN.left - right, height: height - MARGIN.top - MARGIN.bottom - strip - cards },
  };
}

function yPosition(value, domain, plot) {
  return plot.height - ((value - domain.min) / (domain.max - domain.min)) * plot.height;
}

function appendClip(defs, id, plot, { y, height, sideBleed = 0 }) {
  const clip = svgNode('clipPath', null, { id });
  clip.append(svgNode('rect', null, { x: -sideBleed, y, width: plot.width + sideBleed * 2, height: Math.max(0, height) }));
  defs.append(clip);
}

 
function appendGradient(defs, id, tone, { strong, clear }) {
  const gradient = svgNode('linearGradient', `chart-gradient chart-gradient--${tone}`, {
    id, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: strong, y2: strong === clear ? clear + 1 : clear,
  });
  gradient.append(
    svgNode('stop', 'chart-gradient__strong', { offset: 0 }),
    ...(tone === 'negative' ? [svgNode('stop', 'chart-gradient__mid', { offset: PLAN_FILL_MID })] : []),
    svgNode('stop', 'chart-gradient__clear', { offset: 1 }),
  );
  defs.append(gradient);
}

 
function appendGrid(svg, domain, plot, xs) {
  const grid = svgNode('g', 'chart-grid', { transform: `translate(${plot.x} ${plot.y})` });
  domain.ticks.forEach((tick, index) => {
    const y = yPosition(tick, domain, plot);
    grid.append(svgNode('line', null, { x1: 0, y1: y, x2: plot.width, y2: y }));
    const next = domain.ticks[index + 1];
    if (next !== undefined) {
      const middle = yPosition((tick + next) / 2, domain, plot);
      grid.append(svgNode('line', 'chart-grid__minor', { x1: 0, y1: middle, x2: plot.width, y2: middle }));
    }
    svg.append(svgText('chart-axis-label chart-axis-label--y', formatVoc(tick), { x: 0, y: plot.y + y, 'dominant-baseline': 'middle' }));
  });
  svg.append(svgText('chart-axis-label chart-axis-label--y chart-axis-title', 'VOC', { x: 0, y: plot.y - MARGIN.top + AXIS_TITLE_Y, 'dominant-baseline': 'middle' }));
  for (const x of xs) grid.append(svgNode('line', 'chart-grid__minor', { x1: x, y1: 0, x2: x, y2: plot.height }));
  svg.append(grid);
}

export const isPeriodBucket = (bucket) => bucket.from !== bucket.to;
 
export const axisLabel = (bucket, withYear = false, scale = null) => {
  if (scale === 'month' && isPeriodBucket(bucket)) return formatMonth(bucket.from, withYear);
  const day = (withYear ? formatDate : formatDayMonth)(bucket.from);
  return isPeriodBucket(bucket) ? `с ${day}` : day;
};

const edgeAnchor = (index, length) => (index === 0 ? 'start' : index === length - 1 ? 'end' : 'middle');

function appendXAxis(svg, series, points, frame, indices, { withYear, scale }) {
  const labels = svgNode('g', 'chart-axis chart-axis--x', { transform: `translate(${frame.plot.x} 0)` });
  for (const index of indices) {
    labels.append(svgText('chart-axis-label', axisLabel(series[index], withYear, scale), {
      x: points[index].x,
      y: frame.plot.y + frame.plot.height + MARGIN.bottom - 4,
      'text-anchor': edgeAnchor(index, series.length),
    }));
  }
  svg.append(labels);
}

 




const CARD = { width: 240, height: 24 };


const CARD_GAP = 4;
 
const CARD_TOP = CARD_GAP * 2;
const CARD_ZONE = CARD_TOP + CARD.height + CARD_GAP;
const CARD_LIMIT = 5;


export const SHOW_EVENT_CARDS = false;
 
const CARD_MEASURED = CARD_LIMIT * 3;
const CARD_LABELS = { [INCIDENT_EVENT]: 'Авария', [ANOMALY_EVENT]: 'Крит. снижение', [SUSTAINED_EVENT]: 'Инцидент' };
 
const CARD_TONES = Object.fromEntries(EVENT_LANES.map(({ kind, tone }) => [kind, tone]));



const CARD_NUMBER_SUFFIX = { [INCIDENT_EVENT]: 'затронуто', [ANOMALY_EVENT]: 'к норме', [SUSTAINED_EVENT]: 'к плану' };
const CARD_NUMBER_HINT = { [INCIDENT_EVENT]: 'затронуто', [ANOMALY_EVENT]: 'VOC к средней окна', [SUSTAINED_EVENT]: 'к нижней границе плана' };

 
function cardNumber({ event, gap }) {
  if (event.kind !== INCIDENT_EVENT) return formatDelta(roundDelta(-gap));
  if (gap === null || gap === undefined) return 'доля не указана';
  if (gap === 0) return '<10\u00a0%';
  return `${formatNumber(gap * 100, 0)}\u00a0%`;
}

 
function cardDetails(candidate, text) {
  const { event, impact, ratings, voc } = candidate;
  const lead = text.detail.split(' · ')[0];
  const subject = event.kind === INCIDENT_EVENT
    ? lead
    : [lead, `VOC ${formatVoc(roundVoc(voc))}`, formatRatings(ratings)].join(' · ');
  return [subject, `Вклад в VOC канала: ${formatDelta(roundDelta(-impact))}`];
}

 
function eventCard(event, tone, text, label, number, date) {
  const suffix = number === 'доля не указана' ? '' : CARD_NUMBER_SUFFIX[event.kind];
  const card = element('button', 'chart-card glass');
  card.type = 'button';
  if (event.kind === INCIDENT_EVENT) card.style.setProperty('--accident-tone', accidentColor(event.effect, event.duration_seconds));
  card.setAttribute('aria-label', `${date}. ${label}: ${number} ${CARD_NUMBER_HINT[event.kind]}. ${POINT_HINT}`);
  

  card.append(statusDot(tone, 'event'), element('span', 'chart-card__date', date.slice(0, 5)), tag(text.title, text.color));
  card.append(element('span', 'chart-card__value', suffix ? `${number} ${suffix}` : number));
  return card;
}

function appendEventCards(stage, svg, candidates, series, points, plot, tooltip, interaction, context) {
  for (const old of stage.querySelectorAll('.chart-card')) old.remove();
  if (!candidates.length) return;
   
  const drafts = candidates.slice(0, CARD_MEASURED).map((candidate) => {
    const { event } = candidate;
    const feed = eventText(event, context);
    const text = { tone: CARD_TONES[event.kind], label: CARD_LABELS[event.kind], number: cardNumber(candidate), date: formatDate(event.date) };
    const card = eventCard(event, text.tone, feed, text.label, text.number, text.date);
    card.style.visibility = 'hidden';
    stage.append(card);
    return { ...candidate, ...text, details: cardDetails(candidate, feed), card, width: Math.ceil(card.offsetWidth || CARD.width) };
  });
   
  const placed = placeCards(drafts, {
    xs: points.map(({ x }) => x), line: [], width: plot.width, card: CARD, gap: CARD_GAP, limit: CARD_LIMIT,
    rows: [-(MARGIN.top + CARD_ZONE) + CARD_TOP],
  });
  const kept = new Set(placed.map(({ card }) => card));
  for (const { card } of drafts) if (!kept.has(card)) card.remove();
  const stems = svgNode('g', 'chart-cards', { 'aria-hidden': 'true', transform: `translate(${plot.x} ${plot.y})` });
  for (const { event, index, center, rect, label, number, date, card, details } of placed) {
     
    stems.append(svgNode('line', 'chart-cards__stem', { x1: center, y1: rect.y + rect.height, x2: center, y2: plot.height }));
    card.style.left = `${plot.x + rect.x}px`;
    card.style.top = `${plot.y + rect.y}px`;
    card.style.visibility = '';
    const bucket = series[index];
     
    const reveal = () => showChartTooltip(tooltip, {
      content: [element('span', 'chart-tooltip__value', `${date} · ${label} · ${number} ${CARD_NUMBER_HINT[event.kind]}`),
        ...details.map((line) => element('span', 'chart-tooltip__value', line)),
        element('span', 'chart-tooltip__hint', POINT_HINT)],
      x: plot.x + center,
      y: plot.y + plot.height,
    });
    const conceal = () => { tooltip.hidden = true; };
    card.addEventListener('pointerenter', reveal);
    card.addEventListener('focus', reveal);
    card.addEventListener('pointerleave', conceal);
    card.addEventListener('blur', conceal);
    card.dataset.focusCard = `${event.kind}:${event.date}`;
    card.addEventListener('click', (click) => {
      const id = card.dataset.focusCard;
      if (interaction.select && points[index]?.y !== null) interaction.select(index, click);
      else context.setState({ ...context.state, focus: null, days: dateRange(bucket.from, bucket.to), detailEvent: null });
       
      stage.closest('.card')?.querySelector(`[data-focus-card="${id}"]`)?.focus({ preventScroll: true });
    });
  }
  svg.append(stems);
}

 
const laneLabel = (lane, context) => (lane.kind === ROLLOUT_EVENT && context.state.channel ? `${lane.label} ${context.state.channel}` : lane.label);

function stripLegend(lanes, context) {
  const items = lanes.map((lane) => {
    const item = legendItem(laneLabel(lane, context), lane.tone, 'dot');
    item.title = eventHint(lane.kind);
    return item;
  });
  return legendList(items, 'chart-events-legend');
}

function appendEventStrip(svg, lanes, series, points, frame, tooltip, interaction, context) {
  const { plot } = frame;
  const top = plot.y + plot.height + MARGIN.bottom + LANE_GAP;
  const strip = svgNode('g', 'chart-events', { transform: `translate(${plot.x} ${top})`, 'aria-hidden': 'true' });
  const columns = hitColumns(points, plot.width);
  lanes.forEach((lane, row) => {
    const y = row * LANE_HEIGHT + LANE_HEIGHT / 2;
    const label = laneLabel(lane, context);
    strip.append(svgNode('line', 'chart-events__rail', { x1: 0, y1: y, x2: plot.width, y2: y }));
    lane.cells.forEach(({ index }, position) => {
      const next = lane.cells[position + 1];
      if (next?.index !== index + 1) return;
      strip.append(svgNode('line', `chart-events__link tone--${lane.tone}`, { x1: points[index].x, y1: y, x2: points[next.index].x, y2: y }));
    });
    const sizeHint = lane.sizeBy === 'strength' ? SIZE_HINT.strength[lane.kind] : SIZE_HINT.count;
    for (const { index, count, level } of lane.cells) {
      const bucket = series[index];
      const x = points[index].x;
      const dot = svgNode('circle', `chart-events__mark tone--${lane.tone}`, { cx: x, cy: y, r: laneRadius(level) });
      const { left, right } = columns[index];
      const hit = svgNode('rect', 'chart-events__hit', { x: left, y: row * LANE_HEIGHT, width: right - left, height: LANE_HEIGHT });
      const when = bucket.from === bucket.to ? formatDate(bucket.from) : formatInterval(bucket);
      hit.addEventListener('pointerenter', () => {
        dot.classList.add('is-hovered');
        showChartTooltip(tooltip, {
          content: [element('span', 'chart-tooltip__value', `${when} · ${label} · ${formatCount(count)}`),
            element('span', 'chart-tooltip__hint', eventHint(lane.kind)),
            element('span', 'chart-tooltip__hint', sizeHint), element('span', 'chart-tooltip__hint', POINT_HINT)],
          x: plot.x + x,
          y: top + y,
        });
      });
      hit.addEventListener('pointerleave', () => {
        dot.classList.remove('is-hovered');
        tooltip.hidden = true;
      });
       
      hit.addEventListener('click', (event) => {
        if (interaction.select && points[index].y !== null) interaction.select(index, event);
        else context.setState({ ...context.state, focus: null, days: dateRange(bucket.from, bucket.to), detailEvent: null });
      });
      strip.append(dot, hit);
    }
  });
  svg.append(strip);
}

function appendBarGradient(defs, id, tone) {
  const gradient = svgNode('linearGradient', `chart-gradient chart-gradient--${tone}`, { id, x1: 0, x2: 0, y1: 0, y2: 1 });
  gradient.append(
    svgNode('stop', 'chart-gradient__strong', { offset: 0 }),
    ...(tone === 'negative' ? [svgNode('stop', 'chart-gradient__mid', { offset: PLAN_FILL_MID })] : []),
    svgNode('stop', 'chart-gradient__clear', { offset: 1 }),
  );
  defs.append(gradient);
}

const barY = (value, { axis, spec }, plot) => plot.height - (value / axis.max) * plot.height * spec.share;

 
function appendBarsAxis(svg, bars, frame) {
  const { plot } = frame;
  const labels = svgNode('g', 'chart-axis chart-axis--count');
  for (const tick of bars.axis.ticks) {
    labels.append(svgText('chart-axis-label chart-axis-label--count', bars.spec.format(tick), {
      x: frame.width, y: plot.y + barY(tick, bars, plot), 'dominant-baseline': 'middle',
    }));
  }
  labels.append(svgText('chart-axis-label chart-axis-label--count chart-axis-title', bars.spec.caption, {
    x: frame.width, y: plot.y - MARGIN.top + AXIS_TITLE_Y, 'dominant-baseline': 'middle',
  }));
  svg.append(labels);
}

function appendBars(group, series, points, plot, fillId, chartBars) {
   
  const width = Math.max(2, Math.min(7, (plot.width / Math.max(series.length, 1)) * 0.25));
  const bars = svgNode('g', 'chart-bars', filled(fillId));
  series.forEach((bucket, index) => {
    const value = chartBars.spec.value(bucket);
    if (!value) return;
    const height = plot.height - barY(value, chartBars, plot);
    bars.append(svgNode('rect', 'chart-bar', {
      x: points[index].x - width / 2,
      y: plot.height - height,
      width,
      height,
      rx: Math.min(2, width / 2),
    }));
  });
  group.append(bars);
}

function appendPathGroup(group, paths, className, attributes = {}) {
  const layer = svgNode('g', null, attributes);
  for (const path of paths) layer.append(svgNode('path', className, { d: path }));
  group.append(layer);
}

const clipped = (id) => ({ 'clip-path': `url(#${id})` });
const filled = (id) => ({ fill: `url(#${id})` });
const stroked = (id) => ({ stroke: `url(#${id})` });

 
export function zoneStops(top, bottom, height) {
  return planZoneStops(top, bottom, height, ZONE_FADE);
}

 
function appendZoneGradient(defs, id, plot, top, bottom, modifier = '') {
  const gradient = svgNode('linearGradient', `chart-zones${modifier}`, { id, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: 0, y2: plot.height });
  for (const { offset, zone } of zoneStops(top, bottom, plot.height)) {
    gradient.append(svgNode('stop', `chart-zones__stop chart-zones__stop--${zone}`, { offset }));
  }
  defs.append(gradient);
}

 
function bandRadius(node) {
  const host = node.isConnected ? node : globalThis.document?.documentElement;
  const value = host && globalThis.getComputedStyle ? parseFloat(globalThis.getComputedStyle(host).getPropertyValue('--radius-plan-band')) : NaN;
  return Number.isFinite(value) ? value : BAND_RADIUS_FALLBACK;
}

function appendSeries(group, defs, points, plan, domain, ids, plot) {
  const ys = points.filter(({ y }) => y !== null).map(({ y }) => y);
  const [highest, lowest] = [Math.min(...ys), Math.max(...ys)];
  appendPathGroup(group, gapPaths(points), 'chart-line chart-line--gap');
  if (!plan) {
    appendPathGroup(group, linePaths(points), 'chart-line chart-line--default');
    return;
  }

  const top = yPosition(plan.max, domain, plot);
  const bottom = yPosition(plan.min, domain, plot);
   
  const band = svgNode('linearGradient', 'chart-plan-band-gradient', { id: ids.planBand, gradientUnits: 'userSpaceOnUse', x1: 0, x2: plot.width, y1: 0, y2: 0 });
   
  band.append(
    svgNode('stop', 'chart-plan-band-stop chart-plan-band-stop--clear', { offset: 0 }),
    svgNode('stop', 'chart-plan-band-stop chart-plan-band-stop--mid', { offset: 0.3 }),
    svgNode('stop', 'chart-plan-band-stop chart-plan-band-stop--high', { offset: 0.75 }),
    svgNode('stop', 'chart-plan-band-stop', { offset: 1 }),
  );
  defs.append(band);
  const radius = Math.min(bandRadius(group), (bottom - top) / 2);
   
  const blurred = planBandLayers({
    id: `${ids.planBand}-fade`, rect: { x: 0, y: top, width: plot.width, height: bottom - top, rx: radius, ry: radius }, className: 'chart-plan-band',
    fill: `url(#${ids.planBand})`, fade: BAND_FADE, deviation: BAND_BLUR,
    region: { x: -PLOT_BLEED, y: -plot.height, width: plot.width + 2 * PLOT_BLEED, height: plot.height * 3 },
  });
  defs.append(...blurred.defs);
  group.append(...blurred.layers);

  appendClip(defs, ids.above, plot, { y: -PLOT_BLEED, height: top + PLOT_BLEED });
  appendClip(defs, ids.below, plot, { y: bottom, height: plot.height - bottom + PLOT_BLEED });
  appendZoneGradient(defs, ids.zones, plot, top, bottom);
  const clearAbove = Math.max(top - BAND_FILL_GAP, 0);
  const clearBelow = Math.min(bottom + BAND_FILL_GAP, plot.height);
  appendGradient(defs, ids.fillAbove, 'positive', { strong: Math.min(highest, clearAbove), clear: clearAbove });
  appendGradient(defs, ids.fillBelow, 'negative', { strong: Math.max(lowest, clearBelow), clear: clearBelow });

  appendPathGroup(group, areaPaths(points, top), 'chart-area', { ...clipped(ids.above), ...filled(ids.fillAbove) });
  appendPathGroup(group, areaPaths(points, bottom), 'chart-area', { ...clipped(ids.below), ...filled(ids.fillBelow) });
  const lines = linePaths(points);
   
  appendPathGroup(group, lines, 'chart-line chart-line--zones', stroked(ids.zones));
}

 
 
 
export const POINT_HINT = 'Клик покажет события и ключевые срезы этой точки';
export const SELECTED_POINT_HINT = 'Клик снимет выбор';

 
export const partialNote = (bucket) => `Неполный интервал: данные по ${formatDate(bucket.dataEnd)}`;

function tooltipLines(bucket, damageMode) {
  const partial = bucket.partial ? [element('span', 'chart-tooltip__hint', partialNote(bucket))] : [];
  if (!damageMode) return [element('span', 'chart-tooltip__value', `${formatInterval(bucket)} · VOC ${formatVoc(bucket.voc)} · ${formatRatings(bucket.count)}`), ...partial];
  return [
    element('span', 'chart-tooltip__value', `${formatInterval(bucket)} · Урон ${formatDelta(roundVoc(bucket.damage))} · ${formatRatings(bucket.count)}`),
    element('span', 'chart-tooltip__hint', `С пятёрками в этом интервале VOC периода — ${formatVoc(bucket.vocWithFives)}`),
    ...partial,
  ];
}

 
const POINT_EVENT_LINES = 3;

export function pointEvents(lanes, index) {
  const found = lanes.flatMap((lane) => {
    const cell = lane.cells.find((item) => item.index === index);
    return cell ? [{ lane, count: cell.count }] : [];
  });
  if (found.length <= POINT_EVENT_LINES) return { shown: found, rest: 0 };
  const hidden = found.slice(POINT_EVENT_LINES - 1);
  return { shown: found.slice(0, POINT_EVENT_LINES - 1), rest: hidden.reduce((sum, { count }) => sum + count, 0) };
}

function pointEventList({ shown, rest }, context) {
  if (!shown.length) return [];
  const items = shown.map(({ lane, count }) => legendItem(`${laneLabel(lane, context)} · ${formatCount(count)}`, lane.tone, 'dot'));
  const more = rest ? [element('span', 'chart-tooltip__hint', `Ещё ${formatCount(rest)} ${plural(rest, ['событие', 'события', 'событий'])}`)] : [];
  return [legendList(items, null, { stacked: true }), ...more];
}

function showTooltip(tooltip, bucket, point, plot, { selected = false, damageMode = false, events = [] } = {}) {
  showChartTooltip(tooltip, {
    content: [...tooltipLines(bucket, damageMode), ...events, element('span', 'chart-tooltip__hint', selected ? SELECTED_POINT_HINT : POINT_HINT)],
    x: plot.x + point.x,
    y: plot.y + plot.height,
  });
}

function pointTone(value, plan) {
  if (!plan) return 'default';
  if (value > plan.max) return 'above';
  if (value < plan.min) return 'below';
  return 'in-plan';
}

 
function labelBoxes(point, tone, anchor, size) {
  const left = { start: point.x, middle: point.x - size.width / 2, end: point.x - size.width }[anchor];
  const vertical = [
    { x: left, y: point.y - LABEL_OFFSET - size.height, anchor },
    { x: left, y: point.y + LABEL_OFFSET, anchor },
  ];
  if (tone === 'below') vertical.reverse();
  return [
    ...vertical,
    { x: point.x + LABEL_OFFSET, y: point.y - size.height / 2, anchor: 'start' },
    { x: point.x - LABEL_OFFSET - size.width, y: point.y - size.height / 2, anchor: 'end' },
  ].map((box) => ({ ...box, width: size.width, height: size.height }));
}

 
const stageSizes = new WeakMap();
 
const lastContexts = new WeakMap();
 
const CALENDAR_WAIT_FRAMES = 120;

function awaitCalendar(block, context, frames = CALENDAR_WAIT_FRAMES) {
  requestAnimationFrame(() => {
    if (lastContexts.get(block) !== context) return;
    if (calendarReady(context)) {
      keepTimelineFocus(block, block.element);
      renderDynamics(block, context);
    }
    else if (frames > 1) awaitCalendar(block, context, frames - 1);
  });
}

 
const labelBoxCache = new Map();
globalThis.document?.fonts?.addEventListener?.('loadingdone', () => labelBoxCache.clear());

function labelBox(node) {
  const key = `${node.getAttribute('class')}|${node.textContent}`;
  const known = labelBoxCache.get(key);
  if (known) return known;
  const { width, height, y } = node.getBBox();
  const box = { width, height, y };
  if (width > 0) labelBoxCache.set(key, box);
  return box;
}

 
function placePointLabels(group, series, points, plan, plot) {
  const values = series.map(({ voc }) => voc);
  const finite = values.filter(Number.isFinite);
  const extremes = [Math.min(...finite), Math.max(...finite)];
  const order = labelOrder(values);
  const labels = order.map((index) => {
    const tone = pointTone(values[index], plan);
    const node = svgText(`chart-point-label chart-point-label--${tone}`, formatVoc(values[index]), { 'dominant-baseline': 'middle' });
    group.append(node);
    return { index, tone, node };
  });
  const measured = labels.map(({ node }) => labelBox(node));
  const placed = labels.map(({ index, tone }, at) => {
    const { width, height, y } = measured[at];
    return { boxes: labelBoxes(points[index], tone, edgeAnchor(index, series.length), { width, height }), extreme: extremes.includes(values[index]), middle: y + height / 2 };
  });
  const marks = points.filter(({ y }) => y !== null)
    .map(({ x, y }) => ({ x: x - POINT_RADIUS, y: y - POINT_RADIUS, width: POINT_RADIUS * 2, height: POINT_RADIUS * 2 }));
  const line = curveSamples(points, LINE_SAMPLE);
  const bounds = { x: 0, y: -MARGIN.top, width: plot.width, height: plot.height + MARGIN.top };
  placeLabels(placed, { marks, line, bounds, gap: LABEL_GAP }).forEach((choice, at) => {
    const { node } = labels[at];
    if (choice < 0) {
      node.remove();
      return;
    }
    const box = placed[at].boxes[choice];
    const x = { start: box.x, middle: box.x + box.width / 2, end: box.x + box.width }[box.anchor];
    node.setAttribute('x', x);
    node.setAttribute('y', box.y + box.height / 2 - placed[at].middle);
    node.setAttribute('text-anchor', box.anchor);
  });
}

 
function attachDayBrush(svg, plotGroup, context, series, points, plot, interaction) {
  if (!series.length) return;
  const brush = svgNode('rect', 'chart-day-brush', { y: 0, height: plot.height, visibility: 'hidden' });
  plotGroup.prepend(brush);
  const columns = hitColumns(points, plot.width);
  const indexAt = (event) => {
    const x = event.clientX - svg.getBoundingClientRect().left - plot.x;
    return Math.max(0, Math.min(series.length - 1, Math.round(x / Math.max(1, plot.width) * (series.length - 1))));
  };
  let drag = null;
  svg.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const box = svg.getBoundingClientRect();
    const x = event.clientX - box.left, y = event.clientY - box.top;
    if (x < plot.x || x > plot.x + plot.width || y < 0 || y > plot.y + plot.height) return;
    event.preventDefault();
    drag = { start: indexAt(event), x: event.clientX, added: event.ctrlKey || event.metaKey };
    svg.setPointerCapture(event.pointerId);
  });
  svg.addEventListener('pointermove', (event) => {
    if (!drag || Math.abs(event.clientX - drag.x) < 4) return;
    const index = indexAt(event), left = Math.min(index, drag.start), right = Math.max(index, drag.start);
    brush.setAttribute('x', columns[left].left);
    brush.setAttribute('width', columns[right].right - columns[left].left);
    brush.setAttribute('visibility', 'visible');
    interaction.suppressClick = true;
  });
  svg.addEventListener('pointerup', (event) => {
    if (!drag) return;
    const from = Math.min(drag.start, indexAt(event)), to = Math.max(drag.start, indexAt(event));
    if (interaction.suppressClick) {
      const days = dateRange(series[from].from, series[to].to);
      context.setState({ ...context.state, focus: null, detailEvent: null, days: drag.added ? [...new Set([...selectionDays(context.state), ...days])].sort() : days });
    } else interaction.select?.(from, event);
    drag = null;
    brush.setAttribute('visibility', 'hidden');
  });
  svg.addEventListener('pointercancel', () => { drag = null; interaction.suppressClick = false; brush.setAttribute('visibility', 'hidden'); });
}

 
function selectedColumns(series, points, plot, state) {
  const group = svgNode('g', 'chart-selected-columns', { 'aria-hidden': 'true' });
  const days = selectionDays(state);
  if (!days.length) return group;
  const columns = hitColumns(points, plot.width);
  series.forEach((bucket, index) => {
    if (points[index].y === null || !days.some((day) => day >= bucket.from && day <= bucket.to)) return;
    const { left, right } = columns[index];
    group.append(svgNode('rect', 'chart-selected-column', { x: left, y: 0, width: right - left, height: plot.height }));
  });
  return group;
}

 
const POINT_MARK_TONES = { above: 'positive', below: 'negative', 'in-plan': 'neutral', default: 'neutral' };

 
function markPoint(circle, prefix, tone) {
  circle.classList.add('is-mark', `chart-point--mark-${tone}`);
}

const lastIndex = (points) => points.reduce((found, { y }, index) => (y === null ? found : index), -1);

 
function appendDamageLine(group, defs, points, plot, ids) {
  const ys = points.filter(({ y }) => y !== null).map(({ y }) => y);
  if (!ys.length) return;
  appendGradient(defs, ids.damage, 'damage-area', { strong: Math.min(...ys), clear: plot.height });
  appendPathGroup(group, areaPaths(points, plot.height), 'chart-area', filled(ids.damage));
  const lines = linePaths(points);
  appendPathGroup(group, lines, 'chart-line chart-line--damage');
}

 
function appendDamageMarks(marks, series, points, state, prefix) {
  const days = selectionDays(state);
  const last = lastIndex(points);
  const group = svgNode('g', 'chart-damage-marks', { 'aria-hidden': 'true' });
  series.forEach((bucket, index) => {
    const point = points[index];
    if (point.y === null) return;
    const selected = days.some((day) => day >= bucket.from && day <= bucket.to);
    if (!selected && index !== last) return;
    const circle = svgNode('circle', 'chart-point chart-point--below', { cx: point.x, cy: point.y, r: POINT_RADIUS });
    circle.classList.toggle('is-selected', selected);
    markPoint(circle, prefix, 'negative');
    group.append(circle);
  });
  marks.append(group);
}

function appendPoints(block, marks, series, points, tooltip, plan, context, plot, interaction, damageMode, prefix, lanes) {
  const last = lastIndex(points);
  const hits = svgNode('g', 'chart-point-hits', { 'aria-hidden': 'true' });
  const group = svgNode('g', 'chart-points');
   
  const columns = hitColumns(points, plot.width);
  const reveals = new Map();
  const selections = new Map();
  interaction.select = (index, event) => selections.get(index)?.(event);
  series.forEach((bucket, index) => {
    const point = points[index];
    if (point.y === null) return;
    const circle = svgNode('circle', `chart-point chart-point--${pointTone(bucket.voc, plan)}`, {
      cx: point.x,
      cy: point.y,
      r: POINT_RADIUS,
    });
    const { left, right } = columns[index];
    const hit = svgNode('rect', 'chart-point-hit', { x: left, y: -MARGIN.top, width: right - left, height: plot.height + MARGIN.top });
    circle.setAttribute('tabindex', '0');
    circle.setAttribute('role', 'button');
    circle.setAttribute('data-focus-date', bucket.from);
    const selected = selectionDays(context.state).some((day) => day >= bucket.from && day <= bucket.to);
    circle.classList.toggle('is-selected', selected);
     
     
    if (bucket.partial) circle.classList.add('chart-point--partial');
    else if (!damageMode && (selected || index === last)) markPoint(circle, prefix, POINT_MARK_TONES[pointTone(bucket.voc, plan)]);
    circle.setAttribute('aria-pressed', String(selected));
    circle.setAttribute('aria-label', `${formatInterval(bucket)}: VOC ${formatVoc(bucket.voc)}, ${damageMode ? `урон ${formatDelta(roundVoc(bucket.damage))}, ` : ''}${formatRatings(bucket.count)}${bucket.partial ? `. ${partialNote(bucket)}` : ''}`);
    const reveal = () => {
      for (const other of group.querySelectorAll('.is-hovered')) other.classList.remove('is-hovered');
      circle.classList.add('is-hovered');
      showTooltip(tooltip, bucket, point, plot, { selected, damageMode, events: pointEventList(pointEvents(lanes, index), context) });
    };
     
    const hide = () => {
      circle.classList.remove('is-hovered');
      const focused = reveals.get(document.activeElement);
      if (focused) {
        focused();
        return;
      }
      tooltip.hidden = true;
    };
    reveals.set(circle, reveal);
    const select = (event) => {
      if (interaction.suppressClick) return;
      const days = dateRange(bucket.from, bucket.to);
      const added = event.ctrlKey || event.metaKey;
      const focus = selected ? null : bucket.from;
      context.setState(added
        ? { ...context.state, focus: null, detailEvent: null, days: toggleDays(selectionDays(context.state), days) }
        : { ...context.state, focus, days: [], detailEvent: null });
      block.element.querySelector(`[data-focus-date="${bucket.from}"]`)?.focus();
    };
    selections.set(index, select);
    for (const target of [circle, hit]) {
      target.addEventListener('mouseenter', reveal);
      target.addEventListener('mouseleave', hide);
    }
    circle.addEventListener('focus', reveal);
    circle.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      select(event);
    });
    circle.addEventListener('blur', () => {
      circle.classList.remove('is-hovered');
      tooltip.hidden = true;
    });
    hits.append(hit);
    group.append(circle);
  });
  marks.append(hits, group);
}



function chartMode(block, context) {
  const lead = element('div', 'chart-legend__lead');
  const count = element('span', 'chart-legend__count', `Оценки: ${formatCount(context.slice.length)}`);
  if (!context.analyst) {
    lead.append(count);
    return lead;
  }
   
  lead.classList.add('chart-legend__lead--mode');
  lead.append(segmented({
    label: 'Показатель графика',
    options: MODE_OPTIONS,
    selected: modeOf(context),
    onSelect: (value) => {
      selectedMode = value;
      renderDynamics(block, context);
    },
  }), count);
  return lead;
}



export const SHOW_PREVIOUS_LINE = false;

function chartLegend(context, { plan, hasPrevious, previous }) {
   
  const shownPrevious = SHOW_PREVIOUS_LINE && hasPrevious && context.analyst;
  const compared = comparedPeriod(context.previousPeriod, context.rows);
  const legend = element('div', 'chart-legend');
   
  const shownTo = [previous.at(-1)?.to ?? compared.to, compared.to].sort()[0];
  const platforms = context.setFilter && platformTabs({ dimensions: context.dimensions, filters: context.state.filters, onChange: (values) => context.setFilter('os', values) });
  if (platforms) {
    const lead = element('div', 'chart-legend__lead');
    lead.append(platforms);
    legend.append(lead);
  }
  legend.append(legendList(modeOf(context) === MODE_DAMAGE
    ? [legendItem(DAMAGE_CAPTION, 'negative', 'line'), legendItem('VOC', 'neutral', 'line')]
    : [
      plan ? legendItem('VOC', null, 'zones') : legendItem('VOC', 'neutral', 'line'),
      plan && legendItem('План', 'plan', 'band'),
       
      shownPrevious && legendItem(`Прошлый период (${formatDayRange(compared.from, shownTo)})`, 'neutral', 'dash'),
    ].filter(Boolean)));
  return legend;
}



export function currentSeries(context, scale) {
  const range = wholeBucketRange(context.period, scale);
  const same = range.from === context.period.from && range.to === context.period.to;
  const rows = same || !context.select ? context.slice : context.select(range).rows;
  return markPartial(shownSeries(rows, same || !context.select ? context.period : range, scale, context.weighted), latestDate(context.allRoles ?? context.rows));
}

function chartModel(context, scale, plan) {
  const current = currentSeries(context, scale);
   
  const previous = shownSeries(context.previousSlice, context.previousPeriod, scale, context.weighted).slice(0, current.length);
  const shownPlan = plan ? { ...plan, min: roundVoc(plan.min), max: roundVoc(plan.max) } : null;
  return {
    scale,
    current,
    previous,
    hasPrevious: previous.some(({ voc }) => voc !== null),
    plan: shownPlan,
     
    domain: chartDomain(current, SHOW_PREVIOUS_LINE && context.analyst ? previous : [], shownPlan),
  };
}

 
function chartBars(current, damageMode) {
  const spec = damageMode ? DAMAGE_BARS : COUNT_BARS;
  const peak = Math.max(0, ...current.map(spec.value));
  if (peak <= 0) return null;
  return { spec, axis: damageMode ? damageAxis(peak) : countAxis(peak) };
}

function drawChart(block, context, stage, tooltip, model, size) {
  const damageMode = modeOf(context) === MODE_DAMAGE;
  const { current, previous, lanes } = model;
  const bars = chartBars(current, damageMode);
  const frame = frameFor(size, bars, stripHeight(lanes), model.cards.length ? CARD_ZONE : 0);
  const { plot } = frame;
  const plan = damageMode ? null : model.plan;
   
  const hasPrevious = SHOW_PREVIOUS_LINE && !damageMode && model.hasPrevious && context.analyst;
  const domain = damageMode ? chartDomain(current, [], null) : model.domain;
  const currentPoints = plotPoints(current, { width: plot.width, height: plot.height, ...domain });
  const previousPoints = plotPoints(previous, { width: plot.width, height: plot.height, ...domain });

  const svg = svgNode('svg', 'chart-svg', {
    width: frame.width,
    height: frame.height,
    viewBox: `0 0 ${frame.width} ${frame.height}`,
    role: 'group',
    'aria-label': `${titleOf(context)} за ${formatDateRange(context.period.from, context.period.to)}`,
  });
  

  svg.append(svgNode('desc', null));
  svg.firstChild.textContent = `${titleOf(context)}, план${hasPrevious ? ', предыдущий период' : ''} и количество оценок`;
  const withYear = spansYears(current);
  const labelWidth = (current.some(isPeriodBucket) ? PERIOD_LABEL_WIDTH : DATE_LABEL_WIDTH)[withYear ? 'year' : 'day'];
  const dated = xLabelIndices(plot.width, current.length, labelWidth);
  appendGrid(svg, domain, plot, dated.map((index) => currentPoints[index].x));
  appendXAxis(svg, current, currentPoints, frame, dated, { withYear, scale: model.scale });
  if (bars) appendBarsAxis(svg, bars, frame);

  const defs = svgNode('defs');
  const prefix = `dynamics-${chartSequence += 1}`;
  const ids = Object.fromEntries(['series', 'marks', 'above', 'below', 'zones', 'fillAbove', 'fillBelow', 'volume', 'damage', 'planBand']
    .map((name) => [name, `${prefix}-${name}`]));
  const bled = { y: -PLOT_BLEED, height: plot.height + PLOT_BLEED * 2 };
  appendClip(defs, ids.series, plot, bled);
  appendClip(defs, ids.marks, plot, { y: -MARGIN.top, height: plot.height + MARGIN.top + PLOT_BLEED, sideBleed: PLOT_BLEED });
  const plotGroup = svgNode('g', 'chart-plot', { transform: `translate(${plot.x} ${plot.y})` });
  const series = svgNode('g', 'chart-series', { 'clip-path': `url(#${ids.series})` });
  const marks = svgNode('g', 'chart-marks', { 'clip-path': `url(#${ids.marks})` });
  const damagePoints = damageMode && bars ? current.map((bucket, index) => ({
    x: currentPoints[index].x, y: bucket.damage === null ? null : barY(bars.spec.value(bucket), bars, plot),
  })) : null;
  if (damagePoints) appendDamageLine(series, defs, damagePoints, plot, ids);
  else if (bars) {
    appendBarGradient(defs, ids.volume, bars.spec.tone);
    appendBars(series, current, currentPoints, plot, ids.volume, bars);
  }
  if (hasPrevious) appendPathGroup(series, linePaths(previousPoints), 'chart-line chart-line--previous');
  appendSeries(series, defs, currentPoints, plan, domain, ids, plot);
  const labels = svgNode('g', 'chart-point-labels', { 'aria-hidden': 'true' });
  marks.append(labels);
  const interaction = { suppressClick: false };
  appendPoints(block, marks, current, currentPoints, tooltip, plan, context, plot, interaction, damageMode, prefix, lanes);
  if (damagePoints) appendDamageMarks(marks, current, damagePoints, context.state, prefix);
  plotGroup.append(selectedColumns(current, currentPoints, plot, context.state), series, marks);
  attachDayBrush(svg, plotGroup, context, current, currentPoints, plot, interaction);
  svg.append(defs, plotGroup);
  if (lanes.length) appendEventStrip(svg, lanes, current, currentPoints, frame, tooltip, interaction, context);

   
  const focused = stage.contains(document.activeElement) ? document.activeElement.getAttribute('data-focus-date') : null;
  tooltip.hidden = true;
  stage.querySelector('.chart-svg')?.remove();
  stage.prepend(svg);
   
  placePointLabels(labels, current, currentPoints, plan, plot);
  appendEventCards(stage, svg, model.cards, current, currentPoints, plot, tooltip, interaction, context);
  if (focused) svg.querySelector(`[data-focus-date="${focused}"]`)?.focus();
}

function renderChart(block, context, scale, plan) {
   
  const base = chartModel(context, scale, plan);
  

  const wanted = context.slice.length > 0;
  const ready = wanted && calendarReady(context);
  if (wanted && !ready) awaitCalendar(block, context);
   
  const events = ready ? calendarEventsOf(context).filter(({ kind }) => !context.weighted || kind !== ANOMALY_EVENT) : [];
  const model = { ...base, lanes: ready ? eventLanes(stripEvents(events, context.analyst), base.current, context.slice) : [],
    cards: SHOW_EVENT_CARDS ? majorEvents(context.analyst ? events : [], base.current, context.slice) : [] };
  const chart = element('div', modeOf(context) === MODE_DAMAGE ? 'chart chart--damage' : 'chart');
  chart.append(chartLegend(context, model));
  const stage = element('div', 'chart-stage');
   
   
  const extra = stripHeight(model.lanes) + (model.cards.length ? CARD_ZONE : 0);
  if (extra) stage.style.setProperty('--chart-events-height', `${extra}px`);
   
  const tooltip = chartTooltip({ spoken: true });
  stage.append(tooltip);
  if (context.slice.length) {
    chart.append(stage);
     
    if (model.lanes.length) chart.append(stripLegend(model.lanes, context));
   
  } else chart.append(stateText('detail', 'Нет оценок за выбранный период графика. Выберите другой период на таймлайне.'));
   
  const timeline = chartTimeline(context, { owner: block, onPreview: (range) => block.previewPeriod(range) });
  chart.append(timeline.node);
  return { chart, model, mode: chartMode(block, context), draw: () => {
    if (context.slice.length) observeStage(stage, (size) => {
      stageSizes.set(block, size);
      drawChart(block, context, stage, tooltip, model, size);
    }, stageSizes.get(block));
    timeline.draw();
  } };
}

 
const SHARED_SCOPE = 'Динамика, события и ключевые срезы';

export function renderDynamics(block, context) {
  lastContexts.set(block, context);
  

  block.setTitle(titleOf(context));
  

   
  const picker = context.periodControl?.shared ? { ...context.periodControl, scope: SHARED_SCOPE } : context.periodControl;
  const period = { ...context.period, ...(picker ? { picker } : {}) };
  const scale = context.step ?? scaleFor(context.period, context.analyst);
  const plan = planFor(context.reference?.plan, {
    channel: context.state.channel,
    from: context.period.from,
    to: context.period.to,
    version: context.weighted ? VOC_21 : null,
  });
  const { chart, draw, model, mode } = renderChart(block, context, scale, plan);
  const download = downloadAction(() => exportFileName(titleOf(context), context), () => dynamicsSheets(context, model, scale));
   
   
  block.setHead({ note: mode, period, controls: [chartScaleTabs(block, context, scale)], actions: [expandAction(block, context), download] });
  block.setContent(chart);
  draw();
}
