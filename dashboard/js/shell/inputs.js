 

const SLICE = ['channel', 'preset', 'from', 'to', 'filters', 'includeCashback', 'roleFocus', 'weighted'];
const SLICED = new Set(['slice', 'previousSlice', 'select', 'period', 'previousPeriod', 'periodControl', 'step', 'stepIsAuto', 'selectAllRoles']);
const DERIVED = { rows: ['includeCashback', 'roleFocus', 'weighted'], allRoles: ['includeCashback', 'weighted'], dimensions: ['channel', 'includeCashback', 'weighted'],
  weighted: ['channel', 'roleFocus', 'weighted'], channelRows: ['channel'], analyst: ['page'], step: ['page'] };
 
const STEP_KEYS = new Set(['step', 'stepIsAuto']);
const KEY_SET = '#keys';
const STALE = { values: new Map() };

const LOCAL = 'local.';
const valueOf = (state, key) => {
  if (key === KEY_SET) return Object.keys(state).sort().join(',');
  return JSON.stringify((key.startsWith(LOCAL) ? state.local?.[key.slice(LOCAL.length)] : state[key]) ?? null);
};
 
const textsOf = (verbatim) => (verbatim?.status === 'idle' || verbatim?.status === 'loading' ? 'pending' : verbatim);

 
export function watchInputs(context, { latest = () => context.state, local = null, texts = false } = {}) {
  const values = new Map();
  let sealed = false;
  const source = () => (sealed ? latest() : context.state);
  const record = (key) => {
    if (typeof key === 'string' && !values.has(key)) values.set(key, valueOf(source(), key));
  };
  const sliceKeys = local ? [...SLICE, `${LOCAL}${local}`] : SLICE;
   
  let copy = null;
  let copying = null;
  const read = (key) => {
    copy = null;
    copying = null;
    record(key);
  };
  const state = new Proxy({}, {
    get(_target, key) {
      if (key === copying) copying = null;
      else read(key);
      return Reflect.get(source(), key);
    },
    has(_target, key) { read(key); return Reflect.has(source(), key); },
    ownKeys() {
      const keys = Reflect.ownKeys(source());
      if (sealed) copy = [...keys];
      else read(KEY_SET);
      return keys;
    },
    getOwnPropertyDescriptor(_target, key) {
      if (copy?.[0] === key) copying = copy.shift();
      else read(key);
      const descriptor = Reflect.getOwnPropertyDescriptor(source(), key);
      return descriptor && { ...descriptor, configurable: true };
    },
  });
  const readSlice = () => sliceKeys.forEach(record);
  const watched = new Proxy(context, {
    get(target, key, receiver) {
      if (key === 'state') return state;
       
      if (key === 'verbatim' && texts) values.set('#verbatim', textsOf(target.verbatim));
       
      if (key === 'pins') values.set('#pins', textsOf(target.pins));
      if (SLICED.has(key)) readSlice();
      DERIVED[key]?.forEach(record);
      if (STEP_KEYS.has(key)) record(target.stepKey ?? 'step');
      return Reflect.get(target, key, receiver);
    },
    ownKeys(target) {
      readSlice();
      return Reflect.ownKeys(target);
    },
  });
  const seal = () => {
    sealed = true;
    return { values };
  };
  return { context: watched, seal };
}

 
export function sameInputs(previous, context) {
  if (!previous || previous === STALE) return false;
  for (const [key, value] of previous.values) {
    const now = key === '#verbatim' ? textsOf(context.verbatim) : key === '#pins' ? textsOf(context.pins) : valueOf(context.state, key);
    if (value !== now) return false;
  }
  return true;
}

 
export const staleInputs = () => STALE;
