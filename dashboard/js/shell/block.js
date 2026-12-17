


import { element, withFullLabel } from '../ui/dom.js';
import { bindShortWords, formatDateRange } from '../core/format.js';
import { icon, withStars } from '../ui/icons.js';
import { periodPicker } from '../components/period-picker.js';
import { stateText } from '../components/status-panel.js';

export const LOADING = 'loading';
export const EMPTY = 'empty';
export const NO_DATA = 'no-data';
export const ERROR = 'error';
export const READY = 'ready';

const TEXTS = {
  [LOADING]: { title: 'Загружаем данные…', detail: '' },
  [EMPTY]: {
    title: 'Нет данных за выбранный период',
     
    compactTitle: 'Нет данных за период',
    detail: 'Измените период или снимите часть фильтров.',
  },
   
  [NO_DATA]: { title: 'Данные не загружены', compactTitle: 'Нет данных', detail: '' },
  [ERROR]: {
    title: 'Данные не загрузились',
    detail: '',
  },
};

function renderState(state, detail, compact = false) {
  const wrap = element('div', `state state--${state}`);
  wrap.setAttribute('role', 'status');

   
  if (state === LOADING) {
    wrap.classList.toggle('state--shaped', Boolean(detail));
    wrap.append(...(detail ? [detail] : [element('div', 'state__skeleton'), element('div', 'state__skeleton')]));
    wrap.append(element('span', 'visually-hidden', TEXTS[LOADING].title));
    return wrap;
  }

   
  const own = typeof detail?.title === 'string' ? detail : null;
  const texts = own ? { ...TEXTS[state], ...own, compactTitle: own.title } : TEXTS[state];
  if (own) detail = own.detail ?? '';
  const detailText = own ? detail : detail || texts.detail;
   
  

  if (compact) {
    const ownLine = !own && state === EMPTY && detail;
    const hint = ownLine ? '' : detailText;
    wrap.classList.add('state--compact');
    wrap.append(stateText('title', ownLine || texts.compactTitle || texts.title));
    if (hint) {
      wrap.setAttribute('title', hint);
      wrap.append(element('span', 'visually-hidden', ` ${hint}`));
    }
    return wrap;
  }
  wrap.append(stateText('title', texts.title));
  if (detailText) wrap.append(stateText('detail', detailText));
  return wrap;
}

 
const AI_LABEL = 'Сделано с AI';

const listOf = (value) => (value === null || value === undefined ? [] : [value].flat());

 
function periodNode({ from, to, title }) {
  const node = element('span', 'card__period');
  node.append(icon('calendar', 'card__icon'), element('span', 'visually-hidden', 'Период: '), element('span', null, formatDateRange(from, to)));
  if (title) {
    node.title = title;
    node.append(element('span', 'visually-hidden', `. ${title}`));
  }
  return node;
}

 
function periodPickerNode(id, scope, { from, to, preset, title, picker }, registerPreview) {
  const node = periodPicker({
    id: `${id}-period-popover`,
    period: { from, to, preset },
    manifestPeriod: picker.manifestPeriod,
    onChange: picker.onChange,
    onReset: picker.onReset,
    scope,
    itemClass: 'card__period-picker',
     
    triggerClass: ['card__period card__period--control', picker.local && 'card__period--local', picker.pill && 'card__period--pill'].filter(Boolean).join(' '),
    iconClass: 'card__icon',
    align: 'end',
    onPreviewReady: registerPreview,
  });
  const trigger = node.querySelector('button');
   
  trigger.dataset.action = 'period';
  if (title) {
    trigger.title = title;
    trigger.setAttribute('aria-label', `${trigger.getAttribute('aria-label')}. ${title}`);
  }
  return node;
}

 
function actionNode({ id, label, icon: name, onClick }) {
  const button = element('button', 'card__action');
  button.type = 'button';
  button.dataset.action = id;
  button.setAttribute('aria-label', label);
  button.append(icon(name, 'card__icon'));
  button.addEventListener('click', onClick);
  return button;
}

function aiNode() {
  const node = element('span', 'card__ai');
  const badge = element('span', 'card__ai-badge');
  badge.append(icon('sparkle', 'card__icon'));
  node.append(element('span', null, AI_LABEL), badge);
  return node;
}

 
function makePageInert(card) {
  const siblings = [];
  for (let node = card; node.parentElement && node !== document.body; node = node.parentElement) {
    siblings.push(...[...node.parentElement.children].filter((sibling) => sibling !== node && !sibling.inert));
  }
  for (const sibling of siblings) sibling.inert = true;
  document.documentElement.classList.add('has-expanded-card');
  return () => {
    for (const sibling of siblings) sibling.inert = false;
    document.documentElement.classList.remove('has-expanded-card');
  };
}

 
export function createBlock({ id, title, modifier, compact = false, level = 2 }) {
  const card = element('section', modifier ? `card ${modifier}` : 'card');
  let collapseOnEscape = null;
  let restorePage = null;
  let updatePeriodPreview = null;

   
  function setExpanded(expanded, onCollapse) {
    if (collapseOnEscape) document.removeEventListener('keydown', collapseOnEscape);
    collapseOnEscape = expanded ? (event) => event.key === 'Escape' && onCollapse() : null;
    if (collapseOnEscape) document.addEventListener('keydown', collapseOnEscape);
    card.classList.toggle('is-expanded', expanded);
    restorePage?.();
    restorePage = expanded ? makePageInert(card) : null;
  }

  const head = element('div', 'card__head');
   
  const pageHead = /(^|\s)card--page-head(\s|$)/.test(modifier ?? '');
  const heading = element(`h${level}`, pageHead ? 'card__title visually-hidden' : 'card__title');
  heading.append(...withStars(bindShortWords(title)));
  const tools = element('div', 'card__tools');
  const marker = element('span', 'card__marker');
   
  const help = element('span', 'card__help');
  heading.append(help);
   
  const status = element('span', 'card__status');
  const vocLabel = element('span', 'card__status');
  head.append(marker, heading, status, vocLabel, tools);

  const body = element('div', 'card__body');
  card.append(head, body);

  return {
    element: card,
     
     
    setTitle(text, full, { hidden = false, link = null } = {}) {
      if (link) link.replaceChildren(...withStars(text));
      heading.replaceChildren(...(link ? [link] : withStars(text)), help);
      withFullLabel(heading, full);
      heading.classList.toggle('visually-hidden', hidden || pageHead);
    },
     
    setStatusLabel(node) {
      status.replaceChildren(...listOf(node));
      card.classList.toggle('card--dev', Boolean(node));
    },
     
    setVocLabel(node) { vocLabel.replaceChildren(...listOf(node)); },
    previewPeriod(next) { updatePeriodPreview?.(next); },
    isExpanded: () => card.classList.contains('is-expanded'),
    setExpanded,
     
    setHead({ marker: lead, help: explain, note, period, controls, actions, ai } = {}) {
      updatePeriodPreview = null;
      const active = document.activeElement;
       
      const focusedAction = tools.contains(active) ? (active.closest?.('.card__period-picker') ? 'period' : active.dataset.action) : undefined;
      marker.replaceChildren(...listOf(lead));
      help.replaceChildren(...listOf(explain));
      tools.replaceChildren(
        ...listOf(note).map((content) => (typeof content === 'string' ? element('span', 'card__note', content) : content)),
        ...(period ? [period.picker ? periodPickerNode(id, period.picker.scope ?? title, period, (preview) => { updatePeriodPreview = preview; }) : periodNode(period)] : []),
        ...listOf(controls),
        ...listOf(actions).map(actionNode),
        ...(ai ? [aiNode()] : []),
      );
      if (focusedAction) tools.querySelector(`[data-action="${focusedAction}"]`)?.focus();
    },
     
    setState(state, detail) {
      if (card.classList.contains('is-expanded')) setExpanded(false);
      body.replaceChildren(
        state === READY ? element('p', 'placeholder', detail) : renderState(state, detail, compact),
      );
    },
    setContent(node) {
      body.replaceChildren(node);
    },
  };
}
