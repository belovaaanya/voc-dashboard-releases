


import { expandFirings } from '../core/firings.js';

const DATA_DIR = 'data/';
const FIXTURE_DIR = 'fixture/';

const SOURCE_DATA = 'data';
export const SOURCE_FIXTURE = 'fixture';
export const SOURCE_EMPTY = 'empty';

async function fetchJson(url, cache) {
  const response = await fetch(url, { cache });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}



function assertManifest(manifest, url) {
  if (!manifest || typeof manifest !== 'object') {
    throw new Error(`${url}: манифест не является объектом`);
  }
  if (!Array.isArray(manifest.files)) {
    throw new Error(`${url}: в манифесте нет массива files`);
  }
   
  if (manifest.empty === true) return manifest;
  if (!manifest.files.some((file) => file?.role === 'ratings')) {
    throw new Error(`${url}: в files нет записи с role "ratings"`);
  }
  return manifest;
}

async function loadManifestFrom(dir) {
  const url = `${dir}manifest.json`;
  

  return assertManifest(await fetchJson(url, 'no-store'), url);
}



async function loadSource() {
  try {
    const manifest = await loadManifestFrom(DATA_DIR);
    return { source: manifest.empty === true ? SOURCE_EMPTY : SOURCE_DATA, dir: DATA_DIR, manifest };
  } catch (dataError) {
    const manifest = await loadManifestFrom(FIXTURE_DIR).catch((fixtureError) => {
      throw new Error(
        `данные недоступны: ${DATA_DIR} — ${dataError.message}; ${FIXTURE_DIR} — ${fixtureError.message}`,
      );
    });
    return { source: SOURCE_FIXTURE, dir: FIXTURE_DIR, manifest, dataError };
  }
}

 
function fileUrl(source, role) {
  const entry = source.manifest.files.find((file) => file?.role === role);
  if (typeof entry?.name !== 'string') {
    throw new Error(`в манифесте нет файла с role "${role}"`);
  }
  return source.dir + entry.name;
}

function hasRole(source, role) {
  return source.manifest.files.some((file) => file?.role === role);
}

function loadRatings(source) {
  return fetchJson(fileUrl(source, 'ratings'), 'default');
}



export function normalizeReference(reference, url = 'reference') {
  if (!reference || typeof reference !== 'object') throw new Error(`${url}: справочник не является объектом`);
  const events = {};
  for (const key of ['rollouts', 'incidents', 'audience', 'features', 'firings']) {
    const value = reference[key] ?? [];
    if (!Array.isArray(value)) throw new Error(`${url}: ${key} не является массивом (data-model §7)`);
    events[key] = value;
  }
  return { ...reference, ...events };
}

 
export async function loadReference(source) {
  const url = fileUrl(source, 'reference');
  return normalizeReference(await fetchJson(url, 'default'), url);
}

 
async function loadFirings(source) {
  if (!hasRole(source, 'firings')) return null;
  const url = fileUrl(source, 'firings');
  const file = await fetchJson(url, 'default');
  if (!Array.isArray(file?.dates) || !Array.isArray(file?.items)) throw new Error(`${url}: нет массивов dates и items (data-model §7)`);
  return expandFirings(file);
}

let opening = null;

 
export function startLoading() {
  if (!opening) {
    opening = loadSource().then(async (source) => {
      if (source.source === SOURCE_EMPTY) return { source, rows: [], reference: null };
      const [rows, reference, firings] = await Promise.all([
        loadRatings(source),
        hasRole(source, 'reference') ? loadReference(source) : Promise.resolve(null),
        loadFirings(source).catch((error) => {
          console.error(error);
          return null;
        }),
      ]);
      return { source, rows, reference: reference && firings ? { ...reference, firings } : reference };
    });
     
    opening.catch(() => {});
  }
  return opening;
}

 
export async function loadPins(opened, { fresh = false } = {}) {
  const source = fresh ? { ...opened, manifest: await loadManifestFrom(opened.dir) } : opened;
  return hasRole(source, 'pins') ? fetchJson(fileUrl(source, 'pins'), 'default') : null;
}

 
export function loadVerbatim(source) {
  return fetchJson(fileUrl(source, 'verbatim'), 'default');
}
