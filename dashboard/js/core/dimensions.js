


import { annotationValues } from './annotations.js';
import { recentCache } from './recent.js';

function viaReference(row, reference, field) {
  const mapping = reference?.operations?.[row.channel];
  if (!mapping) return [];
  const values = new Set();
  for (const trigger of row.operations ?? []) {
    const value = mapping[trigger]?.[field];
    if (value) values.add(value);
  }
  return [...values];
}

 
export const OS_IOS = 'ios';
export const OS_ANDROID = 'and';
const OS_CODES = new Map([['ios', OS_IOS], ['and', OS_ANDROID], ['android', OS_ANDROID]]);
const OS_TITLES = new Map([[OS_IOS, 'iOS'], [OS_ANDROID, 'Android']]);

 
export function osCode(value) {
  return typeof value === 'string' ? OS_CODES.get(value.trim().toLowerCase()) ?? null : null;
}

export function osName(code) {
  const text = typeof code === 'string' ? code.trim() : '';
  return text ? OS_TITLES.get(osCode(text)) ?? text : null;
}

 
export const DIMENSION_CAPTION = {
  segment: 'Сегмент',
  trigger: 'Триггер',
  product: 'Продукт',
  problem_type: 'Категория негатива',
  problem: 'Проблема',
  os: 'ОС',
  category: 'Основной негатив',
};

 
export const CHANNEL_DIMENSION = 'channel';

 
export const MOBILE_CHANNEL = 'АБМ';



const NO_SEGMENT = 'Без сегмента';
export const NOT_SEGMENTS = new Set([NO_SEGMENT, 'NA']);

export const DIMENSIONS = [
  {
    key: 'segment',
    title: 'Сегменты',
    allCaption: 'Все сегменты',
     
    hidden: NOT_SEGMENTS,
    values: (row) => [row.segment],
  },
  {
    key: 'trigger',
    title: 'Триггеры',
    allCaption: 'Все триггеры',
    values: (row) => row.operations ?? [],
  },
  {
    key: 'cp',
    title: 'Дирекции',
    allCaption: 'Все дирекции',
    values: (row, reference) => viaReference(row, reference, 'kp'),
  },
  {
    key: 'product',
    title: 'Продукты',
    allCaption: 'Все продукты',
    values: (row, reference) => viaReference(row, reference, 'product'),
  },
  {
    key: 'domain',
    title: 'Функ. область',
    allCaption: 'Все функ. области',
    values: (row) => annotationValues(row, 'domain'),
  },
  {
    key: 'role',
    title: 'Роли',
    allCaption: 'Все роли',
    values: (row) => [row.role],
  },
  {
    key: 'os',
    title: 'Опер. система',
    allCaption: 'Все опер. системы',
     
    channels: [MOBILE_CHANNEL],
    values: (row) => [osName(row.device_os)],
  },
];

 
export function availableDimensions(rows, reference) {
  return DIMENSIONS.map((dimension) => {
    const values = new Set();
    for (const row of rows) {
      for (const value of dimension.values(row, reference)) {
        if (value && !dimension.hidden?.has(value)) values.add(value);
      }
    }
    const options = [...values].sort((a, b) => a.localeCompare(b, 'ru'));
    return { ...dimension, options };
  }).filter((dimension) => dimension.options.length > 0);
}

 
const byChannel = recentCache();

export function channelDimensions(rows, channel, reference) {
  return byChannel(rows, channel ?? null, () => ({
    reference,
    dimensions: availableDimensions(rows.filter((row) => !channel || row.channel === channel), reference)
      .filter((dimension) => !channel || !dimension.channels || dimension.channels.includes(channel)),
  }), (cached) => cached.reference === reference).dimensions;
}

 
export function platformOptions(dimensions) {
  const names = [OS_ANDROID, OS_IOS].map(osName);
  const options = dimensions?.find(({ key }) => key === 'os')?.options ?? [];
  return names.every((name) => options.includes(name)) ? names : [];
}

 
export function servableFilters(filters, dimensions) {
  const options = new Map(dimensions.map(({ key, options }) => [key, new Set(options)]));
  return Object.fromEntries(Object.entries(filters ?? {})
    .map(([key, values]) => [key, (values ?? []).filter((value) => options.get(key)?.has(value))])
    .filter(([, values]) => values.length > 0));
}



export function channelsOf(rows) {
  const channels = new Set();
  for (const row of rows) {
    if (row.channel) channels.add(row.channel);
  }
  return [...channels].sort((a, b) => a.localeCompare(b, 'ru'));
}



const METRIC_SEGMENTS = ['ММБ', 'СБ', 'КИБ'];

export function metricSegments() {
  return [...METRIC_SEGMENTS];
}
