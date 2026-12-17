


import { EMPTY, ERROR, LOADING, NO_DATA, READY, createBlock } from './shell/block.js';
import { renderVocChannel } from './blocks/voc-channel.js';
import { renderDynamics } from './blocks/dynamics.js';
import { renderAntidrivers } from './blocks/antidrivers.js';
import { renderInsights } from './blocks/insights.js';
import { calendarReady, prepareCalendar } from './state/event-analysis.js';
import { renderDistribution } from './blocks/distribution.js';
import { conclusionPlaceholder, conclusionReady, prepareConclusion, detachConclusion, renderConclusion } from './blocks/conclusion.js';
import { renderVerbatimCards } from './blocks/verbatim-cards.js';
import { renderVerbatimTable } from './blocks/verbatim-table.js';
import { renderCallStats } from './blocks/call-stats.js';
import { digestMonthControl, digestSegment, renderDigestDko, renderDigestStability, renderDigestSummary, renderDigestProducts, renderOtherRoles, renderRoles, digestRole, rolesReady } from './blocks/digest.js';
import { renderRollout, renderRolloutCompare, renderRolloutCuts, renderRolloutDynamics } from './blocks/rollout.js';
import { roleTile } from './blocks/role-tiles.js';
import { vocSegment } from './blocks/voc-segment.js';
import { renderPlanDays } from './blocks/plan-days.js';
import { renderEmotions } from './blocks/emotions.js';
import { incidentRule, renderIncidentRules } from './blocks/incident-rules.js';
import { renderRatingPath } from './blocks/rating-path.js';
import { renderTriggerDrift } from './blocks/trigger-drift.js';
import { renderFeatureRollouts } from './blocks/feature-rollouts.js';
import { channelsOf, metricSegments } from './core/dimensions.js';
import { renderEmptyHeader, renderHeader } from './shell/header.js';
import { SECTIONS, renderSideNav, statusTag } from './shell/side-nav.js';
import { syncSnow } from './shell/snow.js';
import { lastRatingDates, localToday } from './core/freshness.js';
import { tag } from './components/tag.js';
import { weightedMeasure } from './core/voc-weighted.js';
import { bindShortWords } from './core/format.js';
import { element } from './ui/dom.js';
import { BETA, blockShown, blockStatus, pageStatus } from './core/features.js';
import { isDeveloperMode, setDeveloperAllowed } from './state/developer-mode.js';
import { alignHeaderAmbient } from './shell/header-ambient.js';
import { compactHeader } from './shell/header-compact.js';
import { sideToggle } from './components/side-toggle.js';
import { titleTooltips } from './components/hover-tooltip.js';
import { statusPanel } from './components/status-panel.js';
import { roleAvatar } from './components/role-avatar.js';
import { pointerGlow } from './components/pointer-glow.js';
import { mountFeedback } from './shell/feedback.js';
import { createLabels } from './core/labels.js';
import { SOURCE_EMPTY, loadPins, loadVerbatim as loadVerbatimFile, startLoading } from './io/loader.js';
import { developerAllowed } from './io/desktop.js';
import { defaultPeriod, metricsBase } from './core/period.js';
import { createSelector } from './state/selection.js';
import { holdPageHeight as holdPage, releasePageHeight as releasePage } from './ui/page-height.js';
import { sameInputs, staleInputs, watchInputs } from './shell/inputs.js';
import { ROLE_SLOTS, roleRule } from './core/digest.js';
import { roleSwitch } from './shell/role-switch.js';
import { DECLINE_RULE, DROP_RULE, PLAN_RULE, SERIES_RULE } from './core/incident-rules.js';
import { groupStep, isAutoStep } from './state/group-step.js';
import { ANALYST_PAGE, DEFAULT_PAGE, LOCAL_PERIOD_BLOCKS, ROLE_FOCUS_PAGE, ROLE_PAGES, onStateChange, opensTable, readState, syncState, toSearch, viewOf, withFilter, writeState } from './state/url-state.js';
import { SHARED_PERIOD, pageChannel, resolveState } from './state/resolve-state.js';
import { validateVerbatim } from './core/verbatim.js';
import { validatePins } from './core/rollout.js';

const NEXT_SLICE = 'Блок появится в следующем слайсе — здесь только каркас.';

const BLOCKS = [
  { id: 'voc-channel', title: 'VOC канала', host: 'metrics', modifier: 'card--metric card--metric-big', compact: true, render: renderVocChannel },
  { id: 'voc-segment-1', title: 'VOC сегмента', host: 'metrics', modifier: 'card--metric card--metric-segment card--plan-glow', compact: true, render: vocSegment(0) },
  { id: 'voc-segment-2', title: 'VOC сегмента', host: 'metrics', modifier: 'card--metric card--metric-segment card--plan-glow', compact: true, render: vocSegment(1) },
  { id: 'voc-segment-3', title: 'VOC сегмента', host: 'metrics', modifier: 'card--metric card--metric-segment card--plan-glow', compact: true, render: vocSegment(2) },
  { id: 'plan-days', title: 'Дни относительно плана', host: 'metrics', modifier: 'card--metric card--metric-plan-days', compact: true, render: renderPlanDays },
  { id: 'distribution', title: 'Распределение оценок', host: 'metrics', modifier: 'card--distribution', render: renderDistribution },
  { id: 'summary', title: 'Главный вывод', host: 'metrics', modifier: 'card--summary pointer-lean-host', render: renderConclusion, ready: conclusionReady, prepare: prepareConclusion, placeholder: conclusionPlaceholder, detach: detachConclusion },
  { id: 'dynamics', title: 'Динамика VOC', host: 'main', modifier: 'card--dynamics card--fill card--wide-head', render: renderDynamics },
  { id: 'antidrivers', title: 'Ключевые срезы', host: 'drivers', modifier: 'card--antidrivers', render: renderAntidrivers, heavy: true },
  { id: 'verbatim-cards', title: 'Топ проблем', host: 'problems', modifier: 'card--verbatim', heavy: true, render: renderVerbatimCards, verbatim: true },
  { id: 'insights', title: 'Календарь событий', host: 'rail-main', modifier: 'card--insights card--fill', render: renderInsights, ready: calendarReady, prepare: prepareCalendar },
   
  { id: 'rating-path', title: 'Путь до оценки', host: 'analyst-top', modifier: 'card--rating-path', render: renderRatingPath, page: ANALYST_PAGE },
   
  { id: 'trigger-drift', title: 'Сдвиг триггеров за квартал', host: 'analyst-top', modifier: 'card--trigger-drift', render: renderTriggerDrift, page: ANALYST_PAGE, heavy: true },
   
   
   
  { id: 'call-stats', title: 'Статистика обзвона', host: 'analyst-top', modifier: 'card--call-stats', page: ANALYST_PAGE, render: renderCallStats, verbatim: true },
   
  { id: 'emotions', title: 'Эмоции', host: 'analyst-top', modifier: 'card--emotions', page: ANALYST_PAGE, render: renderEmotions, verbatim: true },
  { id: 'verbatim-table', title: 'Прямая речь: детализация', host: 'full', modifier: 'card--verbatim-table', page: ANALYST_PAGE, render: renderVerbatimTable, verbatim: true },
   
  { id: 'rollout', title: 'Сравнение выборок', host: 'rollout', modifier: 'card--rollout card--page-head card--bare', render: renderRollout, page: 'rollout' },
  { id: 'rollout-compare', title: 'В раскатке и вне её', host: 'rollout', modifier: 'card--rollout-compare', render: renderRolloutCompare, page: 'rollout' },
  { id: 'rollout-dynamics', title: 'Динамика VOC', host: 'rollout', modifier: 'card--rollout-dynamics', render: renderRolloutDynamics, page: 'rollout' },
  { id: 'rollout-cuts', title: 'Где разница', host: 'rollout', modifier: 'card--rollout-cuts', render: renderRolloutCuts, page: 'rollout' },
   
  { id: 'digest-summary', title: 'VOC-дайджест', host: 'digest-top', modifier: 'card--digest-summary card--page-head card--bare', render: renderDigestSummary, page: 'digest' },
  { id: 'digest-segment-1', title: 'Сегмент', host: 'digest-segments', modifier: 'card--digest-segment', render: digestSegment(0), page: 'digest' },
  { id: 'digest-segment-2', title: 'Сегмент', host: 'digest-segments', modifier: 'card--digest-segment', render: digestSegment(1), page: 'digest' },
  { id: 'digest-segment-3', title: 'Сегмент', host: 'digest-segments', modifier: 'card--digest-segment', render: digestSegment(2), page: 'digest' },
  { id: 'digest-dko', title: 'Категории негатива: антидрайверы', host: 'digest-dko', modifier: 'card--digest-dko', render: renderDigestDko, page: 'digest' },
  { id: 'digest-products', title: 'Продукты: драйверы и антидрайверы', host: 'digest-side', modifier: 'card--digest-products', render: renderDigestProducts, page: 'digest' },
  { id: 'digest-stability', title: 'Категории негатива: стабильность', host: 'digest-side', modifier: 'card--digest-stability', render: renderDigestStability, page: 'digest' },
  { id: 'roles', title: 'VOC ролей', host: 'roles', modifier: 'card--roles card--page-head card--head-end card--bare', render: renderRoles, ready: rolesReady, page: 'roles' },
   
  ...Array.from({ length: ROLE_SLOTS }, (_, index) => ({ id: `role-${index + 1}`, title: 'Роль', host: 'roles', modifier: 'card--role card--avatar-head card--plan-glow pointer-lean-host pointer-lean-host--corner', render: digestRole(index), ready: rolesReady, page: 'roles' })),
   
  { id: 'roles-other', title: 'Другие роли', host: 'roles', modifier: 'card--roles-other card--bare', render: renderOtherRoles, ready: rolesReady, page: 'roles' },
   
  ...Array.from({ length: ROLE_SLOTS }, (_, index) => ({ id: `role-tile-${index + 1}`, title: 'Роль', host: 'role-tiles', modifier: 'card--metric card--role-tile card--avatar-head', compact: true, render: roleTile(index), page: ROLE_FOCUS_PAGE })),
   
  { id: 'incident-rules', title: 'Подбор инцидентов', host: 'incidents', modifier: 'card--incident-rules card--page-head card--bare', render: renderIncidentRules, page: 'incidents' },
  { id: 'incident-plan', title: 'Ниже плана', host: 'incidents', modifier: 'card--incident-rule', render: incidentRule(PLAN_RULE), page: 'incidents' },
  { id: 'incident-series', title: 'Ниже плана несколько дней подряд', host: 'incidents', modifier: 'card--incident-rule', render: incidentRule(SERIES_RULE), page: 'incidents' },
  { id: 'incident-drop', title: 'Снижение к своему уровню', host: 'incidents', modifier: 'card--incident-rule', render: incidentRule(DROP_RULE), page: 'incidents' },
  { id: 'incident-decline', title: 'Затяжное снижение', host: 'incidents', modifier: 'card--incident-rule', render: incidentRule(DECLINE_RULE), page: 'incidents' },
  { id: 'feature-rollouts', title: 'Раскатки фич по версиям', host: 'features', modifier: 'card--feature-rollouts', render: renderFeatureRollouts, page: 'features' },
];


const PRODUCT_TITLE = 'Для продакта';
const BASE_DOCUMENT_TITLE = 'Дашборд VOC для PO B2B';
function pageTitleOf(page) {
  const text = page === DEFAULT_PAGE ? PRODUCT_TITLE : ROLE_PAGES[page] ?? SECTIONS.find(({ id }) => id === page)?.label ?? PRODUCT_TITLE;
  if (typeof document !== 'undefined') document.title = `${text} · ${BASE_DOCUMENT_TITLE}`;
  return text;
}

 
 
 
 
const ROLE_FOCUS_BLOCKS = new Set(['dynamics', 'insights', 'antidrivers', 'verbatim-cards']);
const ROLE_PAGE_HIDDEN = new Set(['voc-segment-1', 'voc-segment-2', 'voc-segment-3', 'distribution']);
const shownOn = (spec, page) => blockShown(spec.id, isDeveloperMode())
  && !(ROLE_PAGES[page] && ROLE_PAGE_HIDDEN.has(spec.id))
  && (page === ROLE_FOCUS_PAGE ? spec.page === page || ROLE_FOCUS_BLOCKS.has(spec.id)
    : spec.page === ROLE_FOCUS_PAGE ? false
    : spec.page === ANALYST_PAGE ? page === ANALYST_PAGE : (spec.page ?? DEFAULT_PAGE) === viewOf(page));



function applyFeatureStatus(blocks) {
  const developer = isDeveloperMode();
  for (const spec of BLOCKS) {
    const block = blocks.get(spec.id);
    block.element.hidden = !blockShown(spec.id, developer);
    const status = blockStatus(spec.id);
    block.setStatusLabel(status === BETA || developer ? statusTag(status) : null);
  }
}

function pageStatusTag(page) {
  const status = pageStatus(page);
  return status === BETA || isDeveloperMode() ? statusTag(status) : null;
}


const waits = (spec, context, acting) => (spec.heavy && !acting) || (spec.ready && !spec.ready(context));
 
const channelRowsCache = new WeakMap();
function channelRowsOf(rows, channel) {
  const saved = channelRowsCache.get(rows);
  if (saved?.channel === channel) return saved.rows;
  const picked = rows.filter((row) => row.channel === channel);
  channelRowsCache.set(rows, { channel, rows: picked });
  return picked;
}



const ANALYSIS_TITLE = 'Динамика и проблемы';
 
const ANALYST_ANALYSIS_TITLE = 'Динамика, события и ключевые срезы';
const ANALYSIS_BLOCKS = ['dynamics', 'insights', 'antidrivers'];
const PROBLEMS_PERIOD = 'problems';
 
const GROUPED_HOSTS = ['main', 'rail-main', 'drivers', 'problems'];

const TEXT_BLOCKS = BLOCKS.filter((spec) => spec.verbatim);
 
const PLAIN_VOC_BLOCKS = new Set(['summary', 'insights', 'antidrivers', 'verbatim-cards']);
function plainVocTag() {
  const node = tag('VOC 1.0', 'neutral');
  node.title = 'Средняя оценка: для VOC 2.1 такого расчёта нет. Оценки — те же, что у VOC 2.1 на этой странице: роль по разметке, с кэшбеком';
  return node;
}

const PIN_BLOCKS = BLOCKS.filter((spec) => spec.page === 'rollout');

 
function showPlaceholder(spec, block) {
  if (spec.placeholder) {
    spec.placeholder(block);
    return;
  }
  block.setHead();
  block.setState(LOADING);
}

 
function afterPaint(callback) {
  const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
  if (typeof requestAnimationFrame === 'function' && !hidden) requestAnimationFrame(() => setTimeout(callback, 0));
  else setTimeout(callback, 0);
}

 
function keepScrollClearOfHeader(header) {
  const sync = () => document.documentElement.style.setProperty('--header-height', `${header.offsetHeight}px`);
  new ResizeObserver(sync).observe(header);
}



let eventsHidden = false;
 
function eventsToggle(row) {
  return sideToggle({
    label: 'События',
    controls: 'rail-main',
    host: row,
    panel: row.querySelector('#rail-main'),
    hostClass: 'group-row--no-rail',
    isHidden: () => eventsHidden,
    onToggle: () => {
      eventsHidden = !eventsHidden;
    },
  });
}

function groupFromSlot(spec) {
  const group = createBlock(spec);
  const slot = document.getElementById(spec.id);
  group.element.querySelector('.card__body').append(...slot.children);
  slot.replaceWith(group.element);
  return group;
}


const HOST_IDS = ['page-title', 'header', 'page-meta', 'metrics', 'main', 'rail-main', 'drivers', 'problems', 'analyst-top', 'full',
  'digest-top', 'digest-segments', 'digest-dko', 'digest-side', 'roles', 'role-tiles', 'incidents', 'rollout', 'features'];

function pageHosts() {
  const hosts = Object.fromEntries(HOST_IDS.map((id) => [id, document.getElementById(id)]));
  hosts.nav = document.getElementById('side-nav');
  return hosts;
}

 
function mountCards(hosts) {
   
  const analysis = groupFromSlot({ id: 'analysis', title: ANALYSIS_TITLE, modifier: 'card--group card--analysis' });
  problemsInGroup = document.getElementById('problems')?.parentElement ?? null;

  const blocks = new Map();
  for (const spec of BLOCKS) {
    const block = createBlock({ ...spec, level: GROUPED_HOSTS.includes(spec.host) ? 3 : 2 });
    blocks.set(spec.id, block);
    hosts[spec.host].append(block.element);
  }

  const setAll = (state, detail) => {
    analysis.setHead();
    for (const block of blocks.values()) {
       
      const body = block.element.querySelector('.card__body');
      if (body) body.inert = false;
      block.setHead();
      block.setState(state, detail);
    }
  };

  for (const spec of BLOCKS) showPlaceholder(spec, blocks.get(spec.id));
  return { analysis, blocks, setAll };
}

 
function showEmptyApp(hosts, cards, manifest) {
  renderEmptyHeader(hosts.header);
  renderSideNav(hosts.nav, null);
  cards.setAll(NO_DATA);
  mountFeedback(document.querySelector('.page'), manifest);
}

 
function showLoadError(hosts, cards, error) {
  hosts.header.replaceChildren(statusPanel('shell-head__notice', { title: 'Данные не загрузились — дашборд показан без шапки' }));
   
  hosts['page-title'].replaceChildren();
  hosts['page-meta'].replaceChildren();
  hosts['page-meta'].hidden = true;
  cards.setAll(ERROR, error.message);
}

 
const currentLocation = () => window.location.search || window.location.pathname;

function keepUrlComplete(state) {
  if (toSearch(state) !== currentLocation()) syncState(state);
}

 
function sliceContext(env, { state, period, eligible, allRoles, dimensions }, { setState, verbatim, requestVerbatim, pins, requestPins }) {
  const select = createSelector({ rows: eligible, state, period, dimensions, reference: env.reference });
  const current = select();
  const context = {
     
    analyst: state.page === ANALYST_PAGE,
     
    developer: isDeveloperMode(),
    rows: eligible,
     
    allRoles,
     
    setFilter: (dimension, values) => {
      const latest = env.latest();
      setState({ ...latest, filters: withFilter(latest.filters, dimension, values), detailEvent: null });
    },
    selectAllRoles: createSelector({ rows: allRoles, state, period, dimensions, reference: env.reference }),
    slice: current.rows,
    previousSlice: current.previous,
    state,
    period,
    previousPeriod: current.previousPeriod,
    reference: env.reference,
     
    weighted: state.weighted && state.roleFocus ? weightedMeasure({ reference: env.reference, channel: state.channel, role: state.roleFocus }) : null,
    label: env.label,
    dimensions,
    segments: env.segments,
    select,
    setState,
     
    navigate: (page, slice) => openPage({ ...env.latest(), ...slice }, setState, page),
    verbatim,
    requestVerbatim,
     
    pins,
    requestPins,
    channelRows: channelRowsOf(env.rows, state.channel),
     
    audience: env.reference?.audience ?? [],
     
    emotions: { labelledFrom: env.reference?.emotions?.labelled_from?.[state.channel] ?? null },
  };
  return context;
}



let beforeRoleFocus = null;
let lastRoleFocus = null;
function withRoleFocusPage(state, page) {
  const entering = page === ROLE_FOCUS_PAGE;
  const selection = { days: [], focus: null, detailEvent: null, driver: null };
  if (entering === (state.page === ROLE_FOCUS_PAGE)) {
     
    const sameRows = (ROLE_PAGES[page] ?? null) === (ROLE_PAGES[state.page] ?? null);
    return sameRows ? { ...state, page } : { ...state, ...selection, page };
  }
  if (entering) {
     
    beforeRoleFocus = { filters: state.filters };
    return { ...state, ...selection, page, roleFocus: ROLE_PAGES[state.page] ?? lastRoleFocus };
  }
  lastRoleFocus = state.roleFocus;
  return { ...state, ...selection, page, filters: withFilter(beforeRoleFocus?.filters ?? {}, 'os', state.filters.os) };
}

 
function renderNav(env, context) {
  const { hosts, source } = env;
  const { state, setState } = context;
  renderSideNav(hosts.nav, { manifest: source.manifest, source: source.source, dataError: source.dataError, rowsInSlice: context.slice.length,
    lastRatings: lastRatingDates(env.rows), today: localToday(),
    page: state.page,
    onNavigate: (page) => openPage(state, setState, page),
    vocVersion: state.vocVersion ?? null,
    onVersionChange: (vocVersion) => setState({ ...state, vocVersion, detailEvent: null }) });
}



function openPage(state, setState, page) {
   
  const otherPage = page !== state.page;
  setState(withRoleFocusPage(state, page));
  if (otherPage) globalThis.scrollTo?.({ top: 0 });
}

 
function externalRoleNotice({ state, rows }, channels, onChannelChange) {
  const role = ROLE_PAGES[state.page];
  if (!role || !roleRule(state.channel, role).external || (state.weighted && rows.length)) return null;
  const other = channels.find((channel) => channel !== state.channel && !roleRule(channel, role).external);
  const notice = statusPanel('shell-head__role-notice', {
    title: `Оценок роли «${role}» в ${state.channel} в дашборде нет — блоки ниже пустые`,
    action: other ? { className: 'shell-head__role-notice-action', text: `Показать ${other}`, onClick: () => onChannelChange(other) } : null,
  });
   
  notice.removeAttribute('role');
  return notice;
}

 
function plainVocNotice(state) {
  if (!state.vocVersion || state.weighted || state.page === 'features') return null;
  return element('span', 'shell-head__compared', bindShortWords('На этой странице VOC 1.0: VOC 2.1 считается только по ролям — на «Главной» и страницах ролей'));
}

function renderPageHeader(env, context) {
  const { hosts, source, channels, label, reference } = env;
  const { state, setState, period, dimensions } = context;
  const onChannelChange = (channel) => setState({ ...state, channel, days: [], detailEvent: null, driver: null });
  renderHeader(hosts.header, {
     
    titleHost: hosts['page-title'],
    metaHost: hosts['page-meta'],
     
    slim: state.page === 'roles',
    channelOnly: state.page === 'incidents' || state.page === 'features',
    pageChannel: pageChannel(state.page, channels),
    periodOnly: state.page === ROLE_FOCUS_PAGE,
     
    homeView: viewOf(state.page) === DEFAULT_PAGE,
    pageTitle: { text: pageTitleOf(state.page), statusNode: pageStatusTag(state.page),
      marker: ROLE_PAGES[state.page] ? roleAvatar(ROLE_PAGES[state.page], 'shell-head__avatar') : null,
      compactMarker: ROLE_PAGES[state.page] ? roleAvatar(ROLE_PAGES[state.page], 'shell-head__compact-avatar') : null,
      aside: ROLE_PAGES[state.page] ? roleSwitch(state.page, (page) => openPage(state, setState, page)) : null,
      notice: externalRoleNotice(context, channels, onChannelChange) ?? plainVocNotice(state) },
     
    month: state.page === 'digest' ? digestMonthControl(context, (month) => setState({ ...state, month })) : null,
    channels,
     
    dimensions: ROLE_PAGES[state.page] ? dimensions.filter(({ key }) => key !== 'role') : dimensions,
    state,
    period,
    label,
    reference,
    manifest: source.manifest,
    source: source.source,
    dataError: source.dataError,
    rowsInSlice: context.slice.length,
     
    comparedTo: viewOf(state.page) === DEFAULT_PAGE ? metricsBase(context.previousPeriod, context.allRoles) : null,
    onChannelChange,
     
    onPeriodChange: (nextPeriod) =>
      setState({ ...state, preset: nextPeriod.preset, from: nextPeriod.from, to: nextPeriod.to, local: {}, days: [], detailEvent: null, driver: null, step: null, problemsStep: null }),
    onFilterChange: context.setFilter,
    onCashbackChange: (includeCashback) => setState({ ...state, includeCashback, detailEvent: null }),
    onFiltersReset: () => setState({ ...state, filters: {}, detailEvent: null }),
  });
}

 
const periodIds = new WeakMap();
const periodOf = (context, id) => (periodIds.set(context, id), context);

 
function localContext(env, { localPeriods, eligible, dimensions }, context, id) {
  const { state, setState } = context;
   
  const latest = env.latest;
  const local = localPeriods[id] ?? null;
   
   
  const selectionReset = id === SHARED_PERIOD ? { days: [], focus: null, detailEvent: null, driver: null, step: null }
    : id === PROBLEMS_PERIOD ? { problemsStep: null } : { detailEvent: null };
  const periodControl = {
    manifestPeriod: env.source.manifest.period,
    local: Boolean(local),
    onChange: (next) => setState({ ...latest(), ...selectionReset, local: { ...latest().local, [id]: { preset: next.preset, from: next.from, to: next.to } } }),
    onReset: local ? () => setState({ ...latest(), ...selectionReset, local: Object.fromEntries(Object.entries(latest().local).filter(([key]) => key !== id)) }) : null,
  };
  if (!local) return periodOf({ ...context, periodControl }, id);
  const localSelect = createSelector({ rows: eligible, state, period: local, dimensions, reference: env.reference });
  const localSlice = localSelect();
  return periodOf({
    ...context,
    slice: localSlice.rows,
    previousSlice: localSlice.previous,
    period: local,
    previousPeriod: localSlice.previousPeriod,
    select: localSelect,
    periodControl,
  }, id);
}

 
 
function cardContext(env, resolved, context, { periodId, stepKey, shared = false }) {
  const baseContext = localContext(env, resolved, context, periodId);
  return periodOf({
    ...baseContext,
     
    periodControl: { ...baseContext.periodControl, pill: true, shared },
    step: groupStep(context.state[stepKey], baseContext.period, context.analyst),
     
    stepIsAuto: isAutoStep(context.state[stepKey]),
    setStep: (step) => context.setState({ ...env.latest(), [stepKey]: step }),
    stepKey,
  }, periodId);
}



function groupContexts(env, resolved, context) {
   
  const analysisContext = cardContext(env, resolved, context, { periodId: SHARED_PERIOD, stepKey: 'step', shared: true });
  const problemsContext = cardContext(env, resolved, context, { periodId: PROBLEMS_PERIOD, stepKey: 'problemsStep' });
  const contextFor = (id) => {
    if (ANALYSIS_BLOCKS.includes(id)) return analysisContext;
    if (id === 'verbatim-cards') return problemsContext;
    return LOCAL_PERIOD_BLOCKS.includes(id) ? localContext(env, resolved, context, id) : context;
  };
  return { analysisContext, contextFor };
}

 
function paintGroupHeads({ analysis }, { roleFocus, page }) {
  const title = page === ANALYST_PAGE ? ANALYST_ANALYSIS_TITLE : ANALYSIS_TITLE;
   
  analysis.setTitle(roleFocus && !ROLE_PAGES[page] ? `${title} · ${roleFocus}` : title);
  const analysisRow = analysis.element.querySelector('.group-row');
   
  if (analysisRow?.querySelector('#rail-main') && !analysisRow.querySelector(':scope > .side-toggle')) analysisRow.append(eventsToggle(analysisRow));
}

 
function actsIn(card) {
  const target = globalThis.event?.target;
  return card.contains(document.activeElement) || Boolean(target?.nodeType && card.contains(target));
}

 
function renderBlocks(blocks, { only, mayDefer, page, live }, contextFor, context, paint) {
  const deferred = [];
   
  for (const spec of only.filter((item) => !shownOn(item, page))) {
    const block = blocks.get(spec.id);
    if (block.element.querySelector('.state--loading')) {
      paint.forget(spec.id);
      block.setHead();
      block.setContent(document.createElement('div'));
    }
  }
  for (const spec of only.filter((item) => shownOn(item, page))) {
    const block = blocks.get(spec.id);
     
    if (paint.current(spec.id, context)) continue;
    const blockContext = contextFor(spec.id);
    const body = block.element.querySelector('.card__body');
    if (mayDefer && waits(spec, blockContext, !live && actsIn(block.element))) {
      if (paint.painted(spec.id)) {
         
        if (body) body.inert = true;
        spec.detach?.(block);
        paint.expire(spec.id);
      } else showPlaceholder(spec, block);
      deferred.push({ spec, steps: spec.prepare?.(blockContext) });
      continue;
    }
    if (body?.inert) body.inert = false;
    paint.draw(spec.id, blockContext, (watched) => {
      if (spec.render) spec.render(block, watched);
      else block.setState(watched.slice.length ? READY : EMPTY, watched.slice.length ? NEXT_SLICE : undefined);
    }, { local: periodIds.get(blockContext), texts: Boolean(spec.verbatim) });
    if (live) paint.markLive(spec.id);
    if (PLAIN_VOC_BLOCKS.has(spec.id)) block.setVocLabel(context.weighted ? plainVocTag() : null);
  }
  return deferred;
}

 
function prepared(steps) {
  try {
    return !steps || steps.next().done;
  } catch {
    return true;
  }
}

 
function createPainter(latest) {
  const inputs = new Map();
  const drawnLive = new Set();
  const draw = (id, context, paintPart, options) => {
    inputs.delete(id);
    const watch = watchInputs(context, { ...options, latest });
    paintPart(watch.context);
    inputs.set(id, watch.seal());
  };
  const paint = (id, context, paintPart, options) => {
    if (!sameInputs(inputs.get(id), context)) draw(id, context, paintPart, options);
  };
  Object.assign(paint, {
    draw,
    current: (id, context) => sameInputs(inputs.get(id), context),
    painted: (id) => inputs.has(id),
    expire: (id) => inputs.set(id, staleInputs()),
    forget: (id) => inputs.delete(id),
    markLive: (id) => drawnLive.add(id),
    isLive: (id) => drawnLive.has(id),
     
    expireLive: () => {
      for (const id of drawnLive) inputs.set(id, staleInputs());
      drawnLive.clear();
    },
    clear: () => inputs.clear(),
  });
  return paint;
}

 
let problemsInGroup = null;
function placeProblems(analyst) {
  const problems = document.getElementById('problems');
  const home = analyst ? document.getElementById('full') : problemsInGroup;
   
  const title = problems?.querySelector('.card__title');
  if (analyst) title?.setAttribute('aria-level', '2');
  else title?.removeAttribute('aria-level');
  if (!problems || !home || problems.parentElement === home) return;
  if (analyst) home.prepend(problems);
  else home.append(problems);
}

 
function paintPage(env, resolved, context, { only, withHeader, mayDefer, live }) {
  const { state } = context;
  const { paint } = env;
   
  const view = viewOf(state.page);
  for (const node of document.querySelectorAll('.page-view')) node.hidden = node.dataset.page !== view;
   
  for (const node of document.querySelectorAll('[data-mode]')) node.hidden = !node.dataset.mode.split(' ').includes(state.page);
  document.getElementById('metrics')?.classList.toggle('metrics-grid--role', Boolean(ROLE_PAGES[state.page]));
  placeProblems(state.page === ANALYST_PAGE);
  if (withHeader) {
    paint('#nav', context, (watched) => renderNav(env, watched));
    paint('#header', context, (watched) => renderPageHeader(env, watched));
  }
  const groups = groupContexts(env, resolved, context);
  if (withHeader) paintGroupHeads(env.cards, state);
  return renderBlocks(env.cards.blocks, { only, mayDefer, page: state.page, live }, groups.contextFor, context, paint);
}



function scrollToTable(target) {
  if (!target?.scrollIntoView) return;
  const stopOn = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
  let last = null;
  let still = 0;
  let timer = null;
  const stop = () => {
    clearTimeout(timer);
    for (const type of stopOn) globalThis.removeEventListener?.(type, stop);
  };
  const started = Date.now();
  const step = () => {
    target.scrollIntoView({ block: 'start' });
    const top = Math.round(target.getBoundingClientRect().top);
    still = top === last ? still + 1 : 0;
    if (still >= 4 || Date.now() - started > 5000) return stop();
    last = top;
    timer = setTimeout(step, 250);
  };
  for (const type of stopOn) globalThis.addEventListener?.(type, stop, { once: true, passive: true });
  step();
}

function startDashboard(env) {
  const { source, rows, reference, cards } = env;
  let verbatim = { status: 'idle', data: null, error: null };
  let failed = false;
  let verbatimPromise = null;
   
  let generation = 0;
   
  let current = null;
  env.latest = () => current;
  env.paint = createPainter(env.latest);

  function requestVerbatim() {
    if (verbatim.status !== 'idle') return verbatimPromise;
    verbatim = { status: 'loading', data: null, error: null };
    verbatimPromise ??= Promise.resolve()
      .then(() => loadVerbatimFile(source))
      .then((data) => {
        validateVerbatim(data);
        verbatim = { status: 'ready', data, error: null };
      })
      .catch((error) => {
        verbatim = { status: 'error', data: null, error: error.message };
      })
      .finally(() => renderRest(TEXT_BLOCKS));
    return verbatimPromise;
  }

  let pins = { status: 'idle', data: null, error: null };
   
  function requestPins({ fresh = false } = {}) {
    if (pins.status === 'loading' || (pins.status !== 'idle' && !fresh)) return;
    pins = { status: 'loading', data: null, error: null };
    Promise.resolve()
      .then(() => loadPins(source, { fresh }))
      .then((data) => {
        pins = { status: 'ready', data: data && validatePins(data), error: null };
      })
      .catch((error) => {
        pins = { status: 'error', data: null, error: error.message };
      })
      .finally(() => renderRest(PIN_BLOCKS));
  }

  

  let heightHeld = false;
  const holdPageHeight = () => {
    if (heightHeld) return;
    heightHeld = true;
    holdPage();
  };
  const releasePageHeight = () => {
    if (!heightHeld) return;
    heightHeld = false;
    releasePage();
  };

   
  let gestureFrom = null;
   
  const writeGesture = (next, gesture) => {
    if (gestureFrom === null || !gesture) {
      gestureFrom = gesture === 'move' ? currentLocation() : null;
      writeState(next);
      return false;
    }
    const back = gesture === 'end' && toSearch(next) === gestureFrom;
    if (back) window.history.back();
    else syncState(next);
    if (gesture === 'end') gestureFrom = null;
    return back;
  };

   
  const setState = (next, { gesture = null } = {}) => {
    holdPageHeight();
    if (gesture !== 'move') env.paint.expireLive();
    if (!writeGesture(next, gesture)) renderSafely(next, { live: gesture === 'move' });
  };

  function render(requested, options) {
    const resolved = resolveState(requested, { rows, reference, channels: env.channels, fallbackPeriod: env.fallbackPeriod, manifestPeriod: source.manifest.period });
    keepUrlComplete(resolved.state);
    if (options.withHeader) current = resolved.state;
    const context = sliceContext(env, resolved, { setState, verbatim, requestVerbatim, pins, requestPins });
    return paintPage(env, resolved, context, options);
  }

  

  function renderSafely(state, { only = BLOCKS, withHeader = true, mayDefer = true, live = false } = {}) {
    try {
      if (mayDefer) generation += 1;
      const deferred = render(state, { only, withHeader, mayDefer, live });
      failed = false;
      const scheduled = generation;
      if (live) return;
       
      const drawNext = () => {
        if (scheduled !== generation) return;
        if (prepared(deferred[0].steps)) renderRest([deferred.shift().spec]);
        if (deferred.length) setTimeout(drawNext, 0);
        else releasePageHeight();
      };
      if (deferred.length) afterPaint(drawNext);
      else if (mayDefer) releasePageHeight();
    } catch (error) {
      failed = true;
      releasePageHeight();
      env.paint.clear();
      env.paint.expireLive();
      cards.setAll(ERROR, error.message);
    }
  }

   
  function renderRest(only) {
    if (failed) return;
    renderSafely(readState(), { only, withHeader: false, mayDefer: false });
  }

   
  const toTable = opensTable(globalThis.location?.search ?? '');
  renderSafely(readState());
  if (toTable) scrollToTable(document.querySelector('.card--verbatim-table') ?? document.getElementById('full'));
  onStateChange((state) => {
    gestureFrom = null;
     
    env.paint.expireLive();
    renderSafely(state);
  });
}

function main() {
  const hosts = pageHosts();
  keepScrollClearOfHeader(hosts.header);
  pointerGlow();
  syncSnow();
  alignHeaderAmbient(hosts.header, globalThis, { onStuck: compactHeader(hosts.header) });
  const cards = mountCards(hosts);
  titleTooltips();

   
   
  Promise.all([startLoading(), developerAllowed().catch(() => false)])
    .then(([{ source, rows, reference }, developer]) => {
      setDeveloperAllowed(developer);
      applyFeatureStatus(cards.blocks);
      if (!Array.isArray(rows)) throw new Error('ratings: ожидался массив объектов (data-model §7)');
      if (source.source === SOURCE_EMPTY) {
        showEmptyApp(hosts, cards, source.manifest);
        return;
      }
      startDashboard({
        hosts, cards, source, rows, reference,
        label: createLabels(reference),
        channels: channelsOf(rows),
        segments: metricSegments(),
         
        fallbackPeriod: defaultPeriod(source.manifest.period),
      });
       
      mountFeedback(document.querySelector('.page'), source.manifest);
    })
    .catch((error) => showLoadError(hosts, cards, error));
}

main();
