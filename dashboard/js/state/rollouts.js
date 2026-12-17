


export const ROLLOUTS_KEY = 'voc.rollouts';
export const NAME_MAX = 40;

let saved = [];
let savedRaw = null;

const isRollout = (item) => typeof item?.id === 'string' && typeof item.name === 'string' && Array.isArray(item.pins);

function storedRaw() {
  try {
    return globalThis.localStorage?.getItem(ROLLOUTS_KEY) ?? null;
  } catch {
    return null;
  }
}

 
export function listRollouts() {
  const raw = storedRaw();
  if (raw === savedRaw) return saved;
  savedRaw = raw;
  try {
    const stored = JSON.parse(raw ?? '[]');
    saved = Array.isArray(stored) ? stored.filter(isRollout) : [];
  } catch {
    saved = [];
  }
  return saved;
}

 
function write(next) {
  saved = next;
  try {
    if (!globalThis.localStorage) return false;
    const raw = JSON.stringify(next);
    globalThis.localStorage.setItem(ROLLOUTS_KEY, raw);
    savedRaw = raw;
    return true;
  } catch {
    return false;
  }
}

 
export function saveRollout({ name, date = null, pins }, replaces = null) {
  const id = globalThis.crypto.randomUUID().slice(0, 8);
  const list = listRollouts();
  const old = list.find((other) => other.id === replaces);
  const item = { id, name: name.trim().slice(0, NAME_MAX), date, pins, previous: old ? [...(old.previous ?? []), old.id] : [] };
  return { id, stored: write(old ? list.map((other) => (other === old ? item : other)) : [...list, item]) };
}

export function removeRollout(id) {
  return write(listRollouts().filter((item) => item.id !== id));
}

 
export function currentRollout(id) {
  const list = listRollouts();
  return id ? list.find((item) => item.id === id || item.previous?.includes(id)) ?? null : list.at(-1) ?? null;
}
