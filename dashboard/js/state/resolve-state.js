 

import { dashboardRows } from '../core/cashback.js';
import { VERSION_CHANNEL } from '../core/antidrivers.js';
import { MOBILE_CHANNEL, channelDimensions, platformOptions, servableFilters } from '../core/dimensions.js';
import { blockShown, pageShown } from '../core/features.js';
import { focusedRole, rowsOfRole, withRoleRules } from '../core/role-focus.js';
import { normalizedDays } from './chart-selection.js';
import { periodFromState } from './controls.js';
import { normalizeDetailEvent } from './detail-event.js';
import { normalizeDriver } from './driver-pick.js';
import { isDeveloperMode } from './developer-mode.js';
import { currentRollout } from './rollouts.js';
import { HOME_PAGE, LOCAL_PERIOD_BLOCKS, PAGES, ROLE_FOCUS_PAGE, ROLE_PAGES, focusInPeriod, withFilter } from './url-state.js';

 
export const SHARED_PERIOD = 'dynamics';

 
export function resolveLocalPeriods(requested, manifestPeriod) {
  const periods = {};
  for (const id of LOCAL_PERIOD_BLOCKS) {
    const local = requested.local?.[id];
    if (!local) continue;
    try {
      periods[id] = periodFromState(local, null, manifestPeriod);
    } catch {
       
    }
  }
  return periods;
}

 
function resolvedDriver(requested, channel) {
  const driver = normalizeDriver(requested.driver);
  return driver && (driver.cut !== 'app_version' || channel === VERSION_CHANNEL) ? driver : null;
}

 
function resolvedDetailEvent(requested, channel, focus) {
  const detail = normalizeDetailEvent(requested.detailEvent);
  return detail && detail.channel === channel && focus && detail.days.includes(focus) ? detail : null;
}



function ofPage(requested) {
  const page = PAGES.includes(requested.page) && pageShown(requested.page, isDeveloperMode()) ? requested.page : HOME_PAGE;
  if (page === ROLE_FOCUS_PAGE) return { ...requested, page, filters: withFilter({}, 'os', requested.filters?.os) };
  if (Object.hasOwn(ROLE_PAGES, page)) return { ...requested, page, roleFocus: ROLE_PAGES[page], filters: withFilter(requested.filters ?? {}, 'role', []) };
  const { roleFocus: _roleFocus, ...rest } = requested;
  return { ...rest, page };
}

 
function tabFilters(filters, dimensions) {
  const [platform, ...others] = filters.os ?? [];
  return !others.length && platformOptions(dimensions).includes(platform) ? { os: [platform] } : {};
}

 
const PAGE_CHANNELS = { features: MOBILE_CHANNEL };

 
export function pageChannel(page, channels) {
  const channel = PAGE_CHANNELS[page];
  return channel && channels.includes(channel) ? channel : null;
}



function withShownVersion({ vocVersion, weighted: _derived, ...rest }) {
  if (!vocVersion || !blockShown('voc-21', isDeveloperMode())) return rest;
  return rest.page === HOME_PAGE || ROLE_PAGES[rest.page] ? { ...rest, vocVersion, weighted: true } : { ...rest, vocVersion };
}

 
export function resolveState(asked, { rows, reference, channels, fallbackPeriod, manifestPeriod }) {
   
  const requested = withShownVersion(ofPage(asked));
  const period = periodFromState(requested, fallbackPeriod, manifestPeriod);
  const localPeriods = resolveLocalPeriods(requested, manifestPeriod);
  const focusPeriods = localPeriods[SHARED_PERIOD] ? [localPeriods[SHARED_PERIOD]] : [];
  const channel = pageChannel(requested.page, channels)
    ?? (requested.channel && channels.includes(requested.channel) ? requested.channel : channels[0] ?? null);
  const allRoles = dashboardRows(rows, requested, reference);
  const exported = channelDimensions(allRoles, channel, reference);
  const dimensions = requested.page === 'rollout' ? withRoleRules(exported, channel) : exported;
  const roleFocus = requested.page === ROLE_FOCUS_PAGE ? focusedRole(requested.roleFocus, channel) : requested.roleFocus ?? null;
  const eligible = roleFocus ? rowsOfRole(allRoles, channel, roleFocus, { markup: Boolean(requested.weighted) }) : allRoles;
  

  const { domain: removedDomain, cp: removedDirection, product: removedProduct, ...requestedFilters } = requested.filters ?? {};
  const filters = servableFilters(requestedFilters, dimensions);
  const state = {
    ...requested,
    filters: requested.page === ROLE_FOCUS_PAGE ? tabFilters(filters, dimensions) : filters,
    channel,
    ...(roleFocus ? { roleFocus } : {}),
    preset: period.preset,
    from: period.from,
    to: period.to,
    focus: focusInPeriod(requested.focus, period, ...focusPeriods),
    ...(requested.days ? { days: normalizedDays(requested.days).filter((day) => focusInPeriod(day, period, ...focusPeriods)) } : {}),
    local: Object.fromEntries(Object.entries(localPeriods).map(([id, { preset, from, to }]) => [id, { preset, from, to }])),
  };
   
  if (state.page === 'rollout') state.rollout = currentRollout(requested.rollout)?.id ?? requested.rollout;
  const driver = resolvedDriver(requested, channel);
  if (driver) state.driver = driver;
  else delete state.driver;
  if (Object.hasOwn(requested, 'detailEvent')) state.detailEvent = resolvedDetailEvent(requested, channel, state.focus);
  return { state, period, localPeriods, eligible, allRoles, dimensions };
}
