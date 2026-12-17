 

import { compareKeys, voc } from './metrics.js';

 
export const MIN_LINK_RATINGS = 30;
export const MAX_LINKS = 60;
 
export const TOP_LINKS = 10;
 
const TONE_FROM = 0.05;
const TONE_FULL = 0.5;

export const BELOW = 'below';
export const ABOVE = 'above';
export const NEAR = 'near';

export const sideOf = (value, average) => (value <= average - TONE_FROM ? BELOW : value >= average + TONE_FROM ? ABOVE : NEAR);
 
export const strengthOf = (value, average) => (sideOf(value, average) === NEAR ? 0 : Math.min(1, Math.abs(value - average) / TONE_FULL));

const byShift = (left, right) => left.shift - right.shift || compareKeys(left.key, right.key);
const byCount = (left, right) => right.count - left.count || compareKeys(left.key, right.key);

 
function shownLinks(links) {
  const sorted = [...links].sort(byShift);
  const must = new Set([...sorted.slice(0, TOP_LINKS), ...sorted.slice(-TOP_LINKS)]);
  for (const link of [...links].sort(byCount)) {
    if (must.size >= MAX_LINKS) break;
    must.add(link);
  }
  return links.filter((link) => must.has(link)).sort(byCount);
}



export function ratingPath(rows) {
  const average = voc(rows);
  const known = rows.filter((row) => row.screen);
  const groups = new Map();
  for (const row of known) {
    for (const trigger of new Set(row.operations ?? [])) {
      const key = JSON.stringify([row.screen, trigger]);
      const group = groups.get(key) ?? { key, screen: row.screen, trigger, count: 0, sum: 0 };
      group.count += 1;
      group.sum += row.mark;
      groups.set(key, group);
    }
  }
  const strong = [...groups.values()].filter(({ count }) => count >= MIN_LINK_RATINGS)
    .map(({ sum, ...link }) => ({ ...link, voc: sum / link.count, shift: (sum - link.count * average) / rows.length }));
  const links = shownLinks(strong);
  return { average, known: known.length, links, strong: strong.length, weak: groups.size - strong.length, nodes: pathNodes(known, links) };
}

export const screenKey = (screen) => `screen:${screen}`;
export const triggerKey = (trigger) => `trigger:${trigger}`;

 
function pathNodes(known, links) {
  const nodes = new Map();
  for (const { screen, trigger } of links) {
    nodes.set(screenKey(screen), { key: screenKey(screen), kind: 'screen', code: screen, count: 0, sum: 0 });
    nodes.set(triggerKey(trigger), { key: triggerKey(trigger), kind: 'trigger', code: trigger, count: 0, sum: 0 });
  }
  for (const row of known) {
    for (const key of [screenKey(row.screen), ...new Set((row.operations ?? []).map(triggerKey))]) {
      const node = nodes.get(key);
      if (!node) continue;
      node.count += 1;
      node.sum += row.mark;
    }
  }
  return [...nodes.values()].map(({ sum, ...node }) => ({ ...node, voc: sum / node.count }));
}

 
export function listedLinks(links, { average, node = null, side = null } = {}) {
  if (node) return links.filter((link) => touches(link, node)).sort((left, right) => left.voc - right.voc || byCount(left, right));
  const sorted = links.filter((link) => !side || sideOf(link.voc, average) === side).sort(byShift);
  return side === ABOVE ? sorted.reverse() : sorted;
}

export const touches = (link, key) => screenKey(link.screen) === key || triggerKey(link.trigger) === key;
