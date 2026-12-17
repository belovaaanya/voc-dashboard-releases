


import { bindShortWords, formatCount, formatDayRange } from '../core/format.js';
import { snowToggle } from './snow.js';
import { themeToggle } from './theme.js';
import { CHANNEL_DIMENSION } from '../core/dimensions.js';
import { element, withFullLabel, withOverflowTitle } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { periodPicker } from '../components/period-picker.js';
import { monthPicker } from '../components/month-picker.js';
import { dataImportControl, dataNoticeControl } from './data-import.js';
import { appUpdateControl } from './app-update.js';
import { focusInBar, headerRow } from './header-compact.js';
import { switchControl } from '../components/switch.js';
import { segmented } from '../components/segmented.js';
import { UNGROUPED, triggerChoices, triggerGroups } from '../components/trigger-choices.js';
import { selectionChip } from '../components/focus-chip.js';
import { filterPopover } from '../components/filter-popover.js';
import { platformTabs } from '../components/platform-tabs.js';

 
 
const HEADER_DIMENSIONS = ['segment', 'role', 'trigger', 'os'];


const MORE_DIMENSIONS = ['role'];
 
let moreOpen = false;



export function renderChannels(channels, state, label, onChange, pageChannel = null) {
  const locked = (channel) => pageChannel !== null && channel !== pageChannel;
  return segmented({
    label: 'Канал',
    caption: 'Канал',
    options: channels.map((channel) => ({
      value: channel,
      label: channel,
      title: locked(channel) ? `${label(CHANNEL_DIMENSION, channel)}. На этой странице только ${pageChannel}` : label(CHANNEL_DIMENSION, channel),
      disabled: locked(channel),
    })),
    selected: state.channel,
    onSelect: onChange,
    size: 'lg',
  });
}



function renderDivider() {
  const divider = element('span', 'filters__divider');
  divider.setAttribute('aria-hidden', 'true');
  return divider;
}

export function filterCaption(dimension, state, label) {
  const selected = state.filters?.[dimension.key] ?? [];
  const caption = element('span', 'filters__control-label');
   
  if (!selected.length) {
    caption.textContent = dimension.allCaption;
    withOverflowTitle(caption);
  }
  else if (selected.length === 1) {
    const [value] = selected;
    caption.textContent = value;
    const full = label(dimension.key, value);
     
    if (full === value) withOverflowTitle(caption);
    else withFullLabel(caption, full);
  } else caption.textContent = `${dimension.title}: ${formatCount(selected.length)}`;
  return caption;
}

 
const SLIM_DIMENSIONS = ['segment', 'os'];

function shownDimensions({ month, channelOnly, periodOnly, slim }) {
  if (month || channelOnly) return [];
  if (periodOnly) return ['os'];
  return slim ? SLIM_DIMENSIONS : HEADER_DIMENSIONS;
}

const SLICE_CAPTIONS = { segment: 'Сегмент', role: 'Роль', trigger: 'Триггеры', os: 'ОС' };

 
function triggerSliceParts(dimension, selected, label, reference, channel) {
  const chosen = new Set(selected);
  const products = triggerGroups(dimension.options ?? [], reference, channel)
    .filter(({ key, values }) => key !== UNGROUPED && values.every((value) => chosen.has(value)));
  const covered = new Set(products.flatMap(({ values }) => values));
  const triggers = selected.filter((value) => !covered.has(value)).map((value) => label(dimension.key, value));
  return { caption: triggers.length ? SLICE_CAPTIONS.trigger : 'Продукт', parts: [...products.map(({ key }) => key), ...triggers] };
}

function insideHidden(node, root) {
  for (let current = node; current && current !== root; current = current.parentElement) if (current.hidden) return true;
  return false;
}

const codeWithLabel = (code, full) => (full === code ? code : `${code} — ${full}`);

 
function sliceChipText(dimension, selected, { label, reference, channel }) {
  const { caption, parts, fullParts = parts } = dimension.key === 'trigger'
    ? triggerSliceParts(dimension, selected, label, reference, channel)
    : { caption: SLICE_CAPTIONS[dimension.key] ?? dimension.title, parts: selected, fullParts: selected.map((value) => codeWithLabel(value, label(dimension.key, value))) };
  const value = parts.length > 2 ? `${parts[0]} и ещё ${formatCount(parts.length - 1)}` : parts.join(', ');
  return { caption, value, full: fullParts.join(', ') };
}

 
function sliceLine(head, dimensions, state, label, reference, onFilterChange, keys) {
  const chips = keys
    .map((key) => dimensions.find((dimension) => dimension.key === key))
    .filter((dimension) => dimension && state.filters?.[dimension.key]?.length)
    .map((dimension) => {
      const { caption, value, full } = sliceChipText(dimension, state.filters[dimension.key], { label, reference, channel: state.channel });
      return selectionChip({
        caption, value, title: full,
        label: `Снять фильтр «${caption}»: ${full}`,
        onClear: () => {
          onFilterChange(dimension.key, []);
          const controls = [...head.querySelectorAll('.filters:not(.filters--period) .filters__control')];
          const own = controls.find((control) => control.dataset.dimension === dimension.key);
           
          const target = own && !insideHidden(own, head) ? own : head.querySelector('[data-action="more-filters"]') ?? controls[0];
          focusInBar(head, target);
        },
      });
    });
  if (!chips.length) return null;
  const line = element('span', 'shell-head__slice');
  line.append(element('span', null, 'Показан срез'), ...chips);
  return line;
}

function periodControl(period, manifestPeriod, onChange) {
  return periodPicker({
    id: 'period-popover',
    period,
    manifestPeriod,
    onChange,
    itemClass: 'filters__item',
    triggerClass: 'filters__control filters__control--period',
    iconClass: 'filters__calendar-icon',
  });
}

function filterControl(dimension, state, label, onChange, reference) {
  const item = element('div', 'filters__item');
  const selected = state.filters?.[dimension.key] ?? [];

  const trigger = element('button', 'filters__control');
  trigger.type = 'button';
  trigger.dataset.dimension = dimension.key;
  trigger.dataset.active = String(selected.length > 0);
  trigger.append(filterCaption(dimension, state, label));

   
  item.append(trigger);
  const { close } = filterPopover({
    item,
    trigger,
    id: `filter-${dimension.key}-popover`,
    optionId: `filter-${dimension.key}`,
    title: dimension.title,
    options: dimension.listed ?? dimension.options,
    unavailable: dimension.unavailable,
    selected,
    optionLabel: (value) => label(dimension.key, value),
    choices: dimension.key === 'trigger'
      ? (onDraft) => triggerChoices({ options: dimension.options, selected, label, reference, channel: state.channel, onChange: onDraft })
      : null,
    returnFocus: true,
    onApply: (values) => onChange(dimension.key, values),
    onReset: () => onChange(dimension.key, []),
  });
   
  if (selected.length) {
    item.classList.add('filters__item--chip');
    const clear = element('button', 'filters__clear');
    clear.type = 'button';
    clear.dataset.clears = dimension.key;
    clear.setAttribute('aria-label', `Снять фильтр «${dimension.title}»`);
    clear.append(icon('close', 'filters__clear-icon'));
    clear.addEventListener('click', () => {
      close();
      onChange(dimension.key, []);
    });
    item.append(clear);
  }
  return item;
}

 
function renderMonth({ value, months, onChange }) {
  const group = element('div', 'filters filters--period');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Месяц');
  group.append(monthPicker({
    id: 'month-popover', month: value, months, onChange,
    itemClass: 'filters__item', triggerClass: 'filters__control filters__control--period', iconClass: 'filters__calendar-icon',
  }));
  return group;
}

 
function renderPeriod(period, manifestPeriod, onPeriodChange) {
  const group = element('div', 'filters filters--period');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Период');
  group.append(periodControl(period, manifestPeriod, onPeriodChange));
  return group;
}



function cashbackSwitch(state, onChange) {
  const item = switchControl({ label: 'С кэшбеком', checked: state.includeCashback !== false, action: 'cashback', onChange });
  item.classList.add('filters__item');
  return item;
}

 
function resetFilters(onFiltersReset) {
  const reset = element('button', 'filters__reset');
  reset.type = 'button';
  reset.dataset.action = 'filters-reset';
  reset.append(icon('reset', 'filters__reset-icon'), element('span', 'filters__reset-label', 'Сбросить фильтры'));
  reset.addEventListener('click', () => onFiltersReset?.());
  return reset;
}



const fitters = new WeakMap();

function fitReset(bar) {
  const reset = bar.querySelector('.filters__reset');
  if (!reset) return;
  const label = 'Сбросить фильтры';
  const sync = () => {
    if (!bar.isConnected) return;
    bar.classList.remove('filters--tight');
    const inner = bar.getBoundingClientRect().right - parseFloat(getComputedStyle(bar).paddingRight) - parseFloat(getComputedStyle(bar).borderRightWidth);
    const tight = reset.getBoundingClientRect().right > inner + 0.5;
    bar.classList.toggle('filters--tight', tight);
    if (tight) {
      reset.setAttribute('aria-label', label);
      reset.title = label;
    } else {
      reset.removeAttribute('aria-label');
      reset.removeAttribute('title');
    }
  };
  fitters.set(bar, sync);
  if (typeof ResizeObserver === 'undefined') return;
  const observer = new ResizeObserver(() => {
    if (!bar.isConnected) observer.disconnect();
    else sync();
  });
  observer.observe(bar);
}

 
function moreFiltersButton(hidden) {
  const button = element('button', 'filters__control filters__more');
  button.type = 'button';
  button.dataset.action = 'more-filters';
  

  const sync = () => {
    button.setAttribute('aria-expanded', String(moreOpen));
    button.classList.toggle('filters__more--open', moreOpen);
    if (moreOpen) {
      button.setAttribute('aria-label', 'Свернуть фильтры');
      button.title = 'Свернуть фильтры';
      button.replaceChildren(icon('chevron-right', 'filters__more-icon'));
    } else {
      button.removeAttribute('aria-label');
      button.removeAttribute('title');
      button.replaceChildren(element('span', 'filters__control-label', 'Ещё фильтры'), icon('chevron-right', 'filters__more-icon'));
    }
    for (const node of hidden) node.hidden = !moreOpen;
  };
  button.addEventListener('click', () => {
    moreOpen = !moreOpen;
    sync();
     
    fitters.get(button.closest('.filters'))?.();
  });
  sync();
  return button;
}



function renderFilters(dimensions, state, label, onFilterChange, reference, onFiltersReset, { keys = HEADER_DIMENSIONS, more = MORE_DIMENSIONS } = {}) {
  const bar = element('div', 'filters');
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Фильтры среза');
  const controls = keys.map((key) => dimensions.find((candidate) => candidate.key === key)).filter(Boolean);
  if (!controls.length) return null;
  const folded = [];
  controls.forEach((dimension, index) => {
    const nodes = [...(index ? [renderDivider()] : []), filterControl(dimension, state, label, onFilterChange, reference)];
     
    if (more.includes(dimension.key) && !state.filters?.[dimension.key]?.length && controls.length > 1) folded.push(...nodes);
    bar.append(...nodes);
  });
  if (folded.length) bar.append(renderDivider(), moreFiltersButton(folded));
  const shown = keys.filter((key) => dimensions.some((candidate) => candidate.key === key));
  if (shown.some((key) => state.filters?.[key]?.length)) {
    bar.append(resetFilters(onFiltersReset));
    fitReset(bar);
  }
  return bar;
}

 
function replaceAround(parent, kept, before, after) {
  if (kept.parentElement !== parent) {
    parent.replaceChildren(...before, kept, ...after);
    return;
  }
  for (const child of [...parent.childNodes]) if (child !== kept) child.remove();
  kept.before(...before);
  kept.after(...after);
}

const shells = new WeakMap();

 
function pageActions() {
  const dataImport = dataImportControl();
  return [dataImport, snowToggle(), themeToggle()].filter(Boolean);
}

 
export function renderEmptyHeader(host) {
  const head = element('header', 'shell-head');
  const appUpdate = appUpdateControl();
  if (appUpdate) head.append(appUpdate);
  const notice = dataNoticeControl();
  if (notice) head.append(notice);
  const top = element('div', 'shell-head__top');
  top.append(element('div', 'shell-head__heading'), ...pageActions());
  head.append(top);
  const meta = element('div', 'shell-head__meta');
  meta.append(element('span', null, 'Данные не загружены. Нажмите «Обновить данные».'));
  head.append(meta);
  host.replaceChildren(head);
}

export function renderHeader(host, context) {
  const {
    channels,
    dimensions,
    state,
    period,
    label,
    manifest,
    comparedTo = null,
    onChannelChange,
    onPeriodChange,
    onFilterChange,
    reference,
    onCashbackChange,
    onFiltersReset,
    slim = false,
    channelOnly = false,
    pageChannel = null,
    periodOnly = false,
    month = null,
    pageTitle = null,
    homeView = false,
    titleHost = null,
    metaHost = null,
  } = context;

  let shell = shells.get(host);
  if (!shell) {
    shell = { head: element('header', 'shell-head'), ...headerRow() };
    shells.set(host, shell);
  }
  const { head, row, bar, update: updateCompact } = shell;
  const headBefore = [];
   
  const appUpdate = appUpdateControl();
  if (appUpdate) headBefore.push(appUpdate);
   
  const dataNotice = dataNoticeControl();
  if (dataNotice) headBefore.push(dataNotice);

  const barBefore = [renderChannels(channels, state, label, onChannelChange, pageChannel)];
   
   
   
  if (!channelOnly) barBefore.push(month ? renderMonth(month) : renderPeriod(period, manifest.period, onPeriodChange));
   
  const cashback = state.weighted ? [] : [cashbackSwitch(state, onCashbackChange)];
   
  if (periodOnly) {
    const platforms = platformTabs({ dimensions, filters: state.filters, onChange: (values) => onFilterChange('os', values), size: 'lg' });
    if (platforms) barBefore.push(platforms);
    barBefore.push(...cashback);
  } else if (month || channelOnly) {
     
  } else if (!slim) {
    const filters = renderFilters(dimensions, state, label, onFilterChange, reference, onFiltersReset);
    if (filters) barBefore.push(filters);
     
    barBefore.push(...cashback);
  } else {
     
    const osFilter = renderFilters(dimensions, state, label, onFilterChange, reference, onFiltersReset, { keys: SLIM_DIMENSIONS, more: [] });
    if (osFilter) barBefore.push(osFilter);
    barBefore.push(...cashback);
  }
  

  const top = element('div', 'shell-head__top');
  const heading = element('div', 'shell-head__heading');
  if (pageTitle) {
    const title = element('h1', 'shell-head__title', pageTitle.text);
    if (pageTitle.marker) {
      title.classList.add('shell-head__title--marked');
      title.prepend(pageTitle.marker);
    }
    heading.append(title);
    if (pageTitle.statusNode) heading.append(pageTitle.statusNode);
    if (pageTitle.aside) heading.append(pageTitle.aside);
  }
  top.append(heading, ...pageActions());

   
  const meta = element('div', 'shell-head__meta');
   
  if (!slim && !month) {
    const base = comparedTo && `Дельта в ${periodOnly ? 'плитках ролей' : 'карточках метрик'} — от ${formatDayRange(comparedTo.from, comparedTo.to)} к ${formatDayRange(period.from, period.to)}`;
    if (base) meta.append(element('span', 'shell-head__compared', bindShortWords(base)));
  }
   
  const slice = homeView && !slim && !month && !channelOnly && !periodOnly
    ? sliceLine(head, dimensions, state, label, reference, onFilterChange, HEADER_DIMENSIONS)
    : null;
  if (slice) meta.append(slice);
  if (pageTitle?.notice) meta.append(pageTitle.notice);
  const metaShown = meta.childNodes.length > 0;

   
  const hosts = [host, titleHost, metaHost].filter(Boolean);
  const focused = hosts.some((node) => node.contains(document.activeElement)) ? document.activeElement : null;
  const focusedRole = focused?.closest?.('.role-switch') ? focused.dataset.action : null;
  const focusedNotice = Boolean(focused?.closest?.('.shell-head__role-notice'));
  if (titleHost) titleHost.replaceChildren(...headBefore, top);
  if (metaHost) {
    metaHost.replaceChildren(...(metaShown ? [meta] : []));
    metaHost.hidden = !metaShown;
  }

  const focusedDimension = focused?.dataset.dimension ?? focused?.dataset.clears;
  const focusedReset = focused?.dataset.action === 'filters-reset';
  const focusedPeriod = Boolean(focused?.closest?.('.filters--period'));
  const focusedCashback = focused?.dataset.action === 'cashback';
  bar.replaceChildren(...barBefore);
  updateCompact({
    name: pageTitle?.text ?? '',
    marker: pageTitle?.compactMarker,
    channel: withFullLabel(element('span', 'shell-head__compact-channel', state.channel), label(CHANNEL_DIMENSION, state.channel)),
    count: shownDimensions({ month, channelOnly, periodOnly, slim })
      .filter((key) => dimensions.some((dimension) => dimension.key === key) && state.filters?.[key]?.length).length,
  });
   
  replaceAround(head, row, titleHost ? [] : [...headBefore, top], metaHost || !metaShown ? [] : [meta]);
  if (head.parentElement !== host) host.replaceChildren(head);
   
  if (focusedReset) head.querySelector('.filters:not(.filters--period) .filters__control')?.focus();
  else if (focusedPeriod) head.querySelector('.filters__control--period')?.focus();
  else if (focusedCashback) head.querySelector('[data-action="cashback"]')?.focus();
   
  else if (focusedRole) {
    const roleHost = titleHost ?? head;
    (roleHost.querySelector(`[data-action="${focusedRole}"]`) ?? roleHost.querySelector('.role-switch__item'))?.focus();
  }
   
  else if (focusedNotice) focusInBar(head, head.querySelector('.segmented [aria-checked="true"], .segmented [aria-selected="true"], .segmented .is-active'));
  else if (focusedDimension) {
    [...head.querySelectorAll('.filters__control')].find((control) => control.dataset.dimension === focusedDimension)?.focus();
  }
}
