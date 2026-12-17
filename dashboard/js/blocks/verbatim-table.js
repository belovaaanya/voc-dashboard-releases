import { EMPTY, ERROR, LOADING } from '../shell/block.js';
import { detailEventChip } from '../components/detail-event-chip.js';
import { driverChip } from '../components/driver-chip.js';
import { driverRows } from '../state/driver-pick.js';
import { groupedChoices, triggerChoices } from '../components/trigger-choices.js';
import { tag } from '../components/tag.js';
import { emptyValue } from '../components/empty-value.js';
import { element, overflowTitle, withFullLabel } from '../ui/dom.js';
import { copyButton } from '../components/copy-button.js';
import { detailRows } from '../state/detail-event.js';
import { formatCount, formatDate, quoted } from '../core/format.js';
import { detailSheets, exportFileName } from '../core/export.js';
import { downloadAction } from '../ui/download.js';
import { icon } from '../ui/icons.js';
import { sortButton } from '../components/sort-button.js';
import { filterPopover } from '../components/filter-popover.js';
import { pagingButtons } from '../components/paging.js';
import { searchField } from '../components/search-field.js';
import { hScroll } from '../components/h-scroll.js';
import { emptyTableRow, statusPanel } from '../components/status-panel.js';
import {
  buildVerbatimRows,
  CLASSIFICATION_HINTS,
  emotionsNoteFor,
  INTENSITY_HINTS,
  INTENSITY_LABELS,
  intensityLabel,
  filterVerbatimRows,
  filterPairParts,
  searchVerbatimRows,
  verbatimFilterOptions,
} from '../core/verbatim.js';

const NONE = '—';
const PAGE_SIZE = 20;


const DEFAULT_SORT = { key: 'date', direction: 'desc' };
 
export const tableView = (id = 'verbatim-filter') => ({ id, query: '', filters: {}, sort: DEFAULT_SORT });
const detailView = tableView();

export function nextSort(current, key) {
  if (current.key === key) return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' };
  return { key, direction: key === 'date' ? 'desc' : 'asc' };
}

 
export function sortVerbatimRows(rows, sort, columns = COLUMNS) {
  const column = columns.find(({ key }) => key === sort.key) ?? columns[0];
  const sign = sort.direction === 'desc' ? -1 : 1;
  const valueOf = (row) => {
    if (column.key === 'date') return row.date ? `${row.date} ${row.time ?? ''}` : null;
    if (column.key === 'rating') return Number.isFinite(row.rating) ? row.rating : null;
    const text = column.text(row);
    return text === NONE ? null : text;
  };
  return rows.map((row, index) => ({ row, index, value: valueOf(row) }))
    .sort((left, right) => {
      if (left.value === null || right.value === null) return (left.value === null) - (right.value === null) || left.index - right.index;
      const order = typeof left.value === 'number' ? left.value - right.value : String(left.value).localeCompare(String(right.value), 'ru', { numeric: true });
      return sign * order || left.index - right.index;
    })
    .map(({ row }) => row);
}

const joined = (values = []) => values.length ? values.join(' · ') : NONE;

 


 
const afterDash = (text) => text.charAt(0).toLocaleLowerCase('ru') + text.slice(1);
const COLUMNS = [
  { key: 'date', label: 'Дата', text: (row) => [formatDate(row.date), row.time].filter(Boolean).join(' ') },
  { key: 'rating', label: 'Оценка', filter: 'rating', text: (row) => String(row.rating) },
  { key: 'comment', label: 'Комментарий', text: (row) => row.comment ?? NONE },
  { key: 'expertise', label: 'Экспертиза', full: 'Разбор обращения сотрудником банка, не слова клиента', text: (row) => row.expertise ?? NONE },
  { key: 'segment', label: 'Сегмент', filter: 'segment', text: (row) => row.segment ?? NONE },
  { key: 'role', label: 'Роль', filter: 'role', text: (row) => row.role ?? NONE },
   
  { key: 'uPin', label: 'U-pin', full: 'идентификатор клиента — юрлица; из выгрузки', private: true, text: (row) => row.uPin ?? NONE },
  { key: 'xPin', label: 'X-pin', full: 'идентификатор уполномоченного лица клиента; из выгрузки', private: true, text: (row) => row.xPin ?? NONE },
  { key: 'cps', label: 'Дирекция', filter: 'cps', text: (row) => joined(row.cps) },
  { key: 'products', label: 'Продукт', filter: 'products', text: (row) => joined(row.products) },
  { key: 'triggers', label: 'Триггер', full: afterDash(CLASSIFICATION_HINTS.trigger), filter: 'triggers', text: (row) => joined(row.triggers) },
  { key: 'categoryGroup', label: 'Группа негатива', full: `Группа категорий основного негатива. ${CLASSIFICATION_HINTS.dko}`, text: (row) => row.categoryGroup ?? NONE },
  { key: 'category', label: 'Категория негатива', full: `Категория основного негатива. ${CLASSIFICATION_HINTS.dko}`, filter: 'category', text: (row) => row.category ?? NONE },
  { key: 'os', label: 'ОС', full: 'Операционная система', filter: 'os', text: (row) => row.os ?? NONE },
  { key: 'appVersion', label: 'Версия приложения', filter: 'appVersion', text: (row) => row.appVersion ?? NONE },
  { key: 'domain', label: 'Функ. область', full: `Функциональная область. ${CLASSIFICATION_HINTS.labeling}`, text: (row) => row.domain ?? NONE },
  { key: 'problemType', label: 'Тип проблемы', full: afterDash(CLASSIFICATION_HINTS.labeling), filter: 'problemType', text: (row) => row.problemType ?? NONE },
  { key: 'problem', label: 'Проблема', full: afterDash(CLASSIFICATION_HINTS.labeling), filter: 'problem', text: (row) => row.problem ?? NONE },
  

  { key: 'emotion', label: 'Эмоция', full: 'автоматическая разметка комментария; соседние эмоции разметка может путать', filter: 'emotion', text: (row) => row.emotion ?? NONE },
  { key: 'intensity', label: 'Накал', full: `накал эмоции: ${INTENSITY_LABELS.map((label, index) => `${label.toLowerCase()} — ${INTENSITY_HINTS[index]}`).join('; ')}; автоматическая разметка комментария`, filter: 'intensity', text: (row) => intensityLabel(row.intensity) ?? NONE },
  { key: 'signals', label: 'Признаки', full: 'угроза уйти, повтор (повторяющееся событие), деньги под угрозой — из разметки; скрытый негатив — оценка 4–5 с негативным тоном и накалом от «Выраженного»', filter: 'signals', text: (row) => joined(row.signals ?? []) },
];

export const COLUMN_LABELS = COLUMNS.map(({ label }) => label);

 
export function visibleColumns(rows, channel = rows.find((row) => row.channel)?.channel) {
  return COLUMNS.filter((column) => column.key !== 'cps' && (column.key !== 'appVersion' || channel === 'АБМ'));
}

 
export function popoverOffset(trigger, host, panelWidth, viewportWidth) {
  const box = trigger.getBoundingClientRect();
  const hostBox = host.getBoundingClientRect();
  const right = Math.min(hostBox.width, viewportWidth - hostBox.left);
  return { x: Math.max(0, Math.min(box.left - hostBox.left, right - panelWidth)), y: box.bottom - hostBox.top };
}

function placePopover(panel, trigger, host) {
  const { x, y } = popoverOffset(trigger, host, panel.offsetWidth, document.documentElement?.clientWidth ?? Infinity);
  panel.style.setProperty('--popover-x', `${x}px`);
  panel.style.setProperty('--popover-y', `${y}px`);
}

const PANEL_FOCUSABLE = '.control-popover__checkbox, .control-popover__reset, .control-popover__apply';

 
function keepFocusAround(panel, trigger) {
  panel.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const focusable = panel.querySelectorAll(PANEL_FOCUSABLE);
    const edge = event.shiftKey ? focusable[0] : focusable[focusable.length - 1];
    if (document.activeElement !== edge) return;
    event.preventDefault();
    trigger.focus();
  });
}

 


const NO_GROUP = 'Без группы';
const NO_DOMAIN = 'Без функ. области';



function groupValues(options, none) {
  const groups = new Map();
  for (const option of options) {
    const key = filterPairParts(option)[0] ?? none;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(option);
  }
  return [...groups].sort(([left], [right]) => (left === none) - (right === none) || left.localeCompare(right, 'ru'))
    .map(([key, values]) => ({ key, values }));
}

export const categoryGroups = (options) => groupValues(options, NO_GROUP);

 
export const problemGroups = (options) => groupValues(options, NO_DOMAIN);
const pairValue = (key) => filterPairParts(key)[1];

function columnChoices(column, options, selected, rows, context) {
  if (column.filter === 'triggers') {
    return (onDraft) => triggerChoices({ options, selected, label: context.label, reference: context.reference, channel: context.state.channel ?? context.slice[0]?.channel, onChange: onDraft });
  }
  if (column.filter === 'problem') {
    return (onDraft) => groupedChoices({
      groups: problemGroups(options), selected, legend: 'Проблемы по функ. областям', valueLabel: pairValue,
      toggleLabel: (caption) => `Проблемы функ. области ${quoted(caption)}`,
      search: { label: 'Поиск по функ. области и проблеме', placeholder: 'Поиск…' },
      onChange: onDraft,
    });
  }
  if (column.filter === 'category') {
    return (onDraft) => groupedChoices({
      groups: categoryGroups(options), selected, legend: 'Категории негатива по группам', valueLabel: pairValue,
      toggleLabel: (caption) => `Категории группы ${quoted(caption)}`,
      search: { label: 'Поиск по группе и категории', placeholder: 'Поиск…' },
      onChange: onDraft,
    });
  }
  return null;
}

function sortHead(column, view, onSort) {
  const active = view.sort.key === column.key;
  const named = column.full ? `${column.label} — ${column.full}` : column.label;
  const button = sortButton({ label: column.label, name: named, direction: active ? view.sort.direction : null,
    next: nextSort(view.sort, column.key).direction, onSort: () => onSort(column.key), className: 'verbatim-head__sort' });
  button.dataset.sort = column.key;
  if (column.full) button.title = named;
  return button;
}

function filterHeader(column, options, host, view, onChange, context, rows, onSort) {
  const selected = view.filters[column.filter] ?? [];
  const trigger = element('button', 'verbatim-head__trigger');
  trigger.type = 'button';
  trigger.dataset.filter = column.filter;
  trigger.dataset.active = String(selected.length > 0);
   
  const named = column.full ? `${column.label} — ${column.full}` : column.label;
  trigger.setAttribute('aria-label', `Фильтр: ${named}${selected.length ? `, выбрано ${formatCount(selected.length)}` : ''}`);
  trigger.title = `Фильтр: ${named}`;
  if (selected.length) trigger.append(element('span', 'verbatim-head__count', formatCount(selected.length)));
  trigger.append(icon('chevron-down', 'verbatim-head__icon'));

   
  const cell = element('span', 'verbatim-head');
  cell.append(sortHead(column, view, onSort), trigger);
   
  const { panel, close } = filterPopover({
    item: cell,
    trigger,
    id: `${view.id}-${column.filter}`,
    title: column.label,
    options,
    selected,
    choices: columnChoices(column, options, selected, rows, context),
    className: 'verbatim-popover',
    inline: false,
    onApply: (values) => onChange(column.filter, values),
    onReset: () => onChange(column.filter, []),
  });
   
  trigger.addEventListener('click', () => {
    if (panel.hidden) return;
    placePopover(panel, trigger, host);
    panel.querySelector(PANEL_FOCUSABLE)?.focus();
  });
  keepFocusAround(panel, trigger);
  return { cell, panel, trigger, close };
}

function tableHead(columns, rows, host, view, onFilter, context, onSort) {
  const head = element('thead');
  const titles = element('tr');
  const panels = [];
  const closers = [];
  const triggers = new Map();
  for (const column of columns) {
    const th = element('th', `verbatim-table__col--${column.key}`);
     
    if (view.sort.key === column.key) th.setAttribute('aria-sort', view.sort.direction === 'asc' ? 'ascending' : 'descending');
    if (column.filter) {
      const { cell, panel, trigger, close } = filterHeader(column, verbatimFilterOptions(rows, column.filter), host, view, onFilter, context, rows, onSort);
      th.append(cell);
      panels.push(panel);
      closers.push(close);
      triggers.set(column.filter, trigger);
    } else {
      const cell = element('span', 'verbatim-head');
      cell.append(sortHead(column, view, onSort));
      th.append(cell);
    }
    titles.append(th);
  }
  head.append(titles);
  return { head, panels, triggers, closers };
}



export function reviewText(item, label, columns = COLUMNS) {
  const value = (column) => {
    const text = column.text(item);
    return column.key === 'segment' && item.segment ? `${text} (${label('segment', item.segment)})` : text;
  };
  const context = columns
    .filter(({ key, private: hidden }) => key !== 'comment' && key !== 'expertise' && !hidden)
    .map((column) => [column.label, value(column)])
    .filter(([, text]) => text && text !== NONE)
    .map(([name, text]) => `${name}: ${text}`);
  const expertise = columns.some(({ key }) => key === 'expertise') && item.expertise ? `Экспертиза: ${item.expertise}` : null;
  return [item.comment ? quoted(item.comment) : null, context.join(' · '), expertise].filter(Boolean).join('\n');
}

 
const LONG_CELL = 12;



function expertiseToggle(row, item, text, expanded) {
  const button = element('button', 'verbatim-table__expand', text);
  button.type = 'button';
  const paint = (open) => {
    row.classList.toggle('is-expanded', open);
    button.setAttribute('aria-expanded', String(open));
  };
  paint(Boolean(expanded?.has(item)));
  button.addEventListener('click', () => {
    const open = !row.classList.contains('is-expanded');
    if (open) expanded?.add(item);
    else expanded?.delete(item);
    paint(open);
  });
  return button;
}

export function tableRow(item, label, columns = COLUMNS, { expanded = null } = {}) {
  const row = element('tr');
  for (const column of columns) {
    const cell = row.appendChild(element('td'));
    const text = column.text(item);
    const signals = column.key === 'signals' && item.signals?.length ? item.signals : null;
    const tagged = (column.key === 'category' && item.category) || Boolean(signals);
     
    if (signals) {
      cell.append(...signals.map((name) => tag(name, 'neutral')));
      overflowTitle(cell, text);
    }
    else if (tagged) cell.append(tag(text, 'neutral'));
    else if (text === NONE) cell.append(emptyValue());
    else if (column.key === 'expertise') cell.append(expertiseToggle(row, item, text, expanded));
    else cell.textContent = text;
    if (column.key === 'segment' && item.segment) withFullLabel(cell, label('segment', item.segment));
     
    else if (!tagged && text !== NONE && column.key !== 'comment' && text.length > LONG_CELL) overflowTitle(cell, text);
    if (column.key === 'comment' || column.key === 'expertise') {
      cell.className = `verbatim-table__text verbatim-table__text--${column.key}`;
      if (text !== NONE && column.key === 'expertise') overflowTitle(cell, text);
       
      if (column.key === 'comment' && item.emotionQuote) cell.title = `Эмоция ${quoted(item.emotion ?? 'нет данных')}: ${quoted(item.emotionQuote)}`;
    }
    if (column.key === 'comment') {
      cell.append(copyButton({
         
        label: `Скопировать отзыв с контекстом: ${[formatDate(item.date), item.segment].filter(Boolean).join(', ')}`,
        className: 'verbatim-table__copy',
        iconName: 'copy',
        text: () => reviewText(item, label, columns),
      }));
    }
  }
  return row;
}

 
function exportCell(item, column) {
  if (column.key === 'rating') return item.rating ?? null;
  const text = column.text(item);
  return text === NONE ? null : text;
}

 
function tableParameters(columns, view) {
  const byFilter = new Map(columns.filter(({ filter }) => filter).map((column) => [column.filter, column]));
  const shown = (key, value) => (key === 'problem' || key === 'category' ? filterPairParts(value)[1] : value);
  const filters = Object.entries(view.filters).filter(([key, values]) => values.length && byFilter.has(key))
    .map(([key, values]) => [`Фильтр колонки: ${byFilter.get(key).label}`, values.map((value) => shown(key, value)).join('; ')]);
  return [...filters, ...(view.query.trim() ? [['Поиск по прямой речи', view.query.trim()]] : [])];
}

export function tableCounter(shown, total) {
  return `Показано ${formatCount(Math.min(shown, total))} из ${formatCount(total)}`;
}

 
export function reachableFilters(filters, rows, columns) {
  const visible = new Set(columns.map(({ filter }) => filter).filter(Boolean));
  return Object.fromEntries(Object.entries(filters)
    .filter(([key]) => visible.has(key))
    .map(([key, values]) => [key, values.filter((value) => verbatimFilterOptions(rows, key).includes(value))])
    .filter(([, values]) => values.length));
}

 
 
export function renderVerbatimTable(block, context) {
  const { detailEvent, driver } = context.state;
  const chips = () => [detailEventChip(context), driverChip(context)].filter(Boolean);
  block.setHead({ controls: chips() });
  if (context.slice.length === 0 && !detailEvent) {
    block.setState(EMPTY);
    return;
  }
   
  const rows = driverRows(detailRows(context), driver, context.reference);
  if (context.verbatim.status === 'idle') context.requestVerbatim();
  if (context.verbatim.status === 'idle' || context.verbatim.status === 'loading') {
    block.setState(LOADING);
    return;
  }
  if (context.verbatim.status === 'error') {
    block.setState(ERROR, context.verbatim.error);
    return;
  }

  const allRows = buildVerbatimRows(rows, context.verbatim.data, context.reference);
  if (!allRows.length) {
    block.setContent(statusPanel('verbatim-detail__none', {
      title: detailEvent || driver ? 'По выбранному событию или строке ключевых срезов нет комментариев и экспертизы'
        : 'В выбранном срезе нет комментариев и экспертизы',
    }));
    return;
  }
  const { content, search, download } = detailTable(allRows, context, detailView);
  block.setHead({ controls: [...chips(), search], actions: download });
  block.setContent(content);
}

 
export function detailTable(allRows, context, view, { name = 'Прямая речь', parameters = [] } = {}) {
  const columns = visibleColumns(allRows, context.state.channel);
  view.filters = reachableFilters(view.filters, allRows, columns);
  const { field: search, input } = searchField({
    className: 'verbatim-search', inputClass: 'verbatim-search__input', label: 'Поиск по прямой речи', placeholder: 'Поиск…', value: view.query,
    onInput: (value) => {
      view.query = value;
      shown = PAGE_SIZE;
      paint();
    },
  });
   
  const found = () => sortVerbatimRows(searchVerbatimRows(filterVerbatimRows(allRows, view.filters), view.query, context.label), view.sort, columns);
  const download = downloadAction(
    () => exportFileName(name, context),
    () => detailSheets(context, {
      header: columns.map(({ label }) => label),
      rows: found().map((item) => columns.map((column) => exportCell(item, column))),
      extra: [...parameters, ...tableParameters(columns, view)],
    }),
  );

  const wrap = element('div', 'verbatim-detail');
  const bar = element('div', 'verbatim-detail__bar');
  const status = element('p', 'verbatim-detail__status');
  status.setAttribute('tabindex', '-1');
  const reset = element('button', 'verbatim-detail__reset', 'Сбросить фильтры');
  reset.type = 'button';
  bar.append(status, reset);
   
  const sinceNote = columns.some((column) => column.key === 'emotion') ? emotionsNoteFor(context) : null;
  if (sinceNote) bar.append(element('p', 'verbatim-detail__since', sinceNote));
  const popovers = element('div', 'verbatim-detail__popovers');
  const table = element('table', 'verbatim-table');
  const scroll = hScroll(table, { label: 'Таблица детализации' });
  const body = element('tbody');
  const paging = element('div', 'verbatim-detail__paging');
  let shown = PAGE_SIZE;
   
  const expanded = new WeakSet();
  let closeAll = () => {};

  function paintHead() {
    const { head, panels, triggers, closers } = tableHead(columns, allRows, wrap, view, (key, values) => {
      view.filters = { ...view.filters, [key]: values };
      shown = PAGE_SIZE;
      paintHead().get(key)?.focus();
      paint();
    }, context, (key) => {
      view.sort = nextSort(view.sort, key);
      shown = PAGE_SIZE;
      paintHead();
      table.querySelector(`.verbatim-head__sort[data-sort="${key}"]`)?.focus();
      paint();
    });
    table.replaceChildren(head, body);
    popovers.replaceChildren(...panels);
    closeAll = () => closers.forEach((close) => close());
    return triggers;
  }

  function paint() {
    const rowsFound = found();
    body.replaceChildren(...rowsFound.slice(0, shown).map((item) => tableRow(item, context.label, columns, { expanded })));
    status.textContent = tableCounter(shown, rowsFound.length);
    reset.hidden = !Object.values(view.filters).some((values) => values.length);
     
    paging.replaceChildren(...pagingButtons({
      shown, total: rowsFound.length, page: PAGE_SIZE, collapsible: false,
      onMore: () => {
        shown += PAGE_SIZE;
        paint();
        return paging.querySelector('.paging-button') ?? status;
      },
    }));
    paging.hidden = !paging.children.length;
    if (!rowsFound.length) body.append(emptyTableRow(columns.length, 'Нет строк по поиску и фильтрам', 'verbatim-table__empty'));
  }

  reset.addEventListener('click', () => {
    view.filters = {};
    shown = PAGE_SIZE;
    paintHead();
    paint();
    input.focus();
  });
   
  scroll.addEventListener('scroll', () => closeAll());
  wrap.append(bar, popovers, scroll, paging);
  paintHead();
  paint();
  return { content: wrap, search, download };
}
