


import { noticeBar } from '../components/notice-bar.js';
import { isLocalHost, postJson, request } from '../io/desktop.js';

const API_APP = 'api/app';
const API_INSTALL = 'api/app/update/install';
 
const POLL_MS = [5_000, 30_000, 120_000];
const POLL_LATER_MS = 30 * 60_000;

let control = null;

 
export function updateLabel(version) {
  return `Доступна версия ${version}`;
}

function buildControl() {
  const { item, text, button: install } = noticeBar({ action: 'app-update', label: 'Обновить' });

  install.addEventListener('click', async () => {
    install.disabled = true;
    text.textContent = 'Скачиваем обновление… Приложение перезапустится само.';
    try {
      const result = await postJson(API_INSTALL);
      if (result.failed) {
        const [error] = result.errors;
        text.textContent = error?.hint ?? 'Не удалось обновить приложение.';
         
        install.hidden = error?.code === 'restart';
        install.disabled = false;
      }
    } catch {
       
    }
  });

  let attempt = 0;
  const poll = async () => {
    const state = await request(API_APP).catch(() => null);
    const available = state?.available;
    if (available && item.hidden) {
      text.textContent = updateLabel(available.version);
      if (available.notes) item.title = available.notes;
      item.hidden = false;
    }
    if (item.hidden) setTimeout(poll, POLL_MS[attempt++] ?? POLL_LATER_MS);
  };
  poll();
  return item;
}

 
export function appUpdateControl() {
  if (!isLocalHost(globalThis.location?.hostname)) return null;
  control ??= buildControl();
  return control;
}
