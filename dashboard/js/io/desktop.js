


const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost']);

let app = null;

export function isLocalHost(hostname) {
  return LOCAL_HOSTS.has(hostname);
}

 
export class AppRefused extends Error {
  constructor(url, status) {
    super(`${url}: HTTP ${status}`);
    this.status = status;
  }
}

 
export async function request(url, options) {
  const response = await fetch(url, { cache: 'no-store', ...options });
  const body = await response.json().catch(() => ({}));
  if (response.status === 422 && Array.isArray(body.errors)) return { failed: true, errors: body.errors };
  if (!response.ok) throw new AppRefused(url, response.status);
  return body;
}

export function postJson(url, body = {}) {
  return request(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

 
export function appState() {
  if (!isLocalHost(globalThis.location?.hostname)) return Promise.resolve(null);
  app ??= request('api/app').then((body) => (typeof body?.version === 'string' ? body : null)).catch(() => null);
  return app;
}



export const DEVELOPER_WAIT_MS = 3000;

export async function developerAllowed(location = globalThis.location, waitMs = DEVELOPER_WAIT_MS) {
  if (!isLocalHost(location?.hostname)) return false;
  if (new URLSearchParams(location?.search ?? '').get('dev') === '0') return false;
  const answer = (async () => {
    const app = await appState();
    if (app) return app.developer === true;
    const local = await request('api/developer').catch(() => null);
    return local?.developer === true;
  })().catch(() => false);
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve(false), waitMs); });
  try {
    return await Promise.race([answer, late]);
  } finally {
    clearTimeout(timer);
  }
}
