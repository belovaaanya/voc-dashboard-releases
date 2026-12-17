


export const PROD = 'prod';
export const BETA = 'beta';
export const DEV = 'dev';
export const OFF = 'off';

 
export const PAGE_STATUS = {
  roles: PROD,
  'role-owner': PROD,
  'role-accountant': PROD,
  'role-finexpert': PROD,
  'role-boss': PROD,
  features: BETA,
  rollout: BETA,
  digest: DEV,
  voc: DEV,
  analyst: DEV,
  roles2: OFF,
  incidents: DEV,
};

 
export const BLOCK_STATUS = {
  'call-stats': DEV,
  emotions: DEV,
  'rating-path': BETA,
  'trigger-drift': DEV,
  'voc-21': DEV,
};

export const pageStatus = (page) => PAGE_STATUS[page] ?? DEV;
export const blockStatus = (id) => BLOCK_STATUS[id] ?? PROD;

 
export const pageShown = (page, developer) => pageStatus(page) !== OFF && (developer || pageStatus(page) !== DEV);
export const blockShown = (id, developer) => developer || blockStatus(id) !== DEV;
