

import { ROLE_ORDER, markupRule, roleRule } from './digest.js';
import { recentCache } from './recent.js';

 
export function focusedRole(requested, channel) {
  const available = ROLE_ORDER.filter((role) => !roleRule(channel, role).external);
  return available.includes(requested) ? requested : available[0];
}

const narrowed = recentCache(ROLE_ORDER.length * 4);

 
export function rowsOfRole(rows, channel, role, { markup = false } = {}) {
  return narrowed(rows, JSON.stringify([channel, role, markup]), () => {
    const { match } = markup ? markupRule(role) : roleRule(channel, role);
    return rows.filter((row) => row.channel === channel && match(row));
  });
}

export const NO_ROLE = 'Без роли';
const CHOICES = [...[...ROLE_ORDER].sort((left, right) => left.localeCompare(right, 'ru')), NO_ROLE];

function ruleDimension(dimension, channel) {
  const rules = ROLE_ORDER.map((role) => [role, roleRule(channel, role)]);
  const unavailable = new Map(rules.filter(([, { external }]) => external).map(([role]) => [role, 'нет данных']));
  return {
    ...dimension,
    cacheKey: 'role-rule',
    options: CHOICES.filter((value) => !unavailable.has(value)),
    listed: CHOICES,
    unavailable,
    values: (row) => [...rules.filter(([, { match }]) => match(row)).map(([role]) => role), ...(row.role ? [] : [NO_ROLE])],
  };
}

const ruled = recentCache(4);

 
export function withRoleRules(dimensions, channel) {
  return ruled(dimensions, channel, () => dimensions.map((dimension) => (dimension.key === 'role' ? ruleDimension(dimension, channel) : dimension)));
}
