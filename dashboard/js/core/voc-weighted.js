


import { recentCache } from './recent.js';

 
export const VOC_21 = '2.1';

export const NO_SCENARIOS = 'нет сценариев в справочнике';

const inPeriod = (date, { from, to }) => date >= from && date <= to;

 
function scenariosOf(row, mapping) {
  const found = new Set();
  for (const trigger of row.operations ?? []) {
    const scenario = mapping[trigger]?.scenario;
    if (scenario) found.add(scenario);
  }
  return found;
}

function scenarioEntry(scenarios, name) {
  if (!scenarios.has(name)) scenarios.set(name, { scenario: name, products: new Set(), weight: 0, markSum: 0, ratings: 0 });
  return scenarios.get(name);
}

 
const productOf = ({ products }) => (products.size === 1 ? [...products][0] : null);

 
export function missingWeighted({ voc: value, reason, coverage }) {
  if (value !== null) return null;
  if (reason === NO_SCENARIOS) return 'В справочнике канала нет сценариев';
  if (!coverage.mappedWeight && !coverage.unmappedFirings) return 'Не загружены срабатывания триггеров за период';
  return 'Срабатывания не сопоставились с оценками по сценариям';
}

 
const roleFirings = recentCache(32);
function firingsOfRole(reference, channel, role) {
  return roleFirings(reference, JSON.stringify([channel, role]), () => (reference.firings ?? [])
    .filter((firing) => firing.channel === channel && firing.role === role)
    .sort((left, right) => (left.date < right.date ? -1 : Number(left.date > right.date))));
}

function firstFrom(firings, date) {
  let low = 0;
  let high = firings.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (firings[middle].date < date) low = middle + 1;
    else high = middle;
  }
  return low;
}

 
export function weightedMeasure({ reference, channel, role }) {
  const firings = reference ? firingsOfRole(reference, channel, role) : [];
  return (ratings, period) => {
    const start = firstFrom(firings, period.from);
    let end = start;
    while (end < firings.length && firings[end].date <= period.to) end += 1;
    return weightedVoc({ ratings, reference, firings: firings.slice(start, end), period, channel, role });
  };
}



export function weightedVoc({ ratings, reference, firings, period, channel, role, slice = null, weightsOs = null }) {
  const mapping = reference?.operations?.[channel] ?? {};
   
  const hasScenarios = Object.values(mapping).some((entry) => entry?.scenario);
  const scenarios = new Map();
  const unmappedTriggers = new Map();
  let firingsWithoutOs = 0;

  for (const firing of firings) {
    if (firing.channel !== channel || firing.role !== role || !inPeriod(firing.date, period)) continue;
    if (weightsOs && firing.os !== weightsOs) {
      if (!firing.os) firingsWithoutOs += firing.count;
      continue;
    }
    const entry = mapping[firing.trigger];
     
    const scenario = entry?.scenario ?? firing.scenario;
    if (scenario) {
      const found = scenarioEntry(scenarios, scenario);
      found.weight += firing.count;
      if (entry?.product) found.products.add(entry.product);
    } else unmappedTriggers.set(firing.trigger, (unmappedTriggers.get(firing.trigger) ?? 0) + firing.count);
  }

  const eligible = ratings.filter((row) => row.channel === channel && row.role === role
    && Number.isFinite(row.mark) && inPeriod(row.appeal_date, period) && (!slice || slice(row)));
  let ratingsWithoutScenario = 0;
  for (const row of eligible) {
    const found = scenariosOf(row, mapping);
    if (!found.size) ratingsWithoutScenario += 1;
    for (const name of found) {
      const entry = scenarioEntry(scenarios, name);
      entry.markSum += row.mark;
      entry.ratings += 1;
    }
    for (const trigger of row.operations ?? []) {
      const { scenario, product } = mapping[trigger] ?? {};
      if (scenario && product) scenarios.get(scenario).products.add(product);
    }
  }

  const all = [...scenarios.values()].map((entry) => ({
    scenario: entry.scenario, product: productOf(entry), products: entry.products,
    weight: entry.weight, ratings: entry.ratings, voc: entry.ratings ? entry.markSum / entry.ratings : null,
  }));
  const counted = all.filter(({ weight, ratings: count }) => weight > 0 && count > 0);
  const countedWeight = counted.reduce((sum, { weight }) => sum + weight, 0);
  const weightWithoutRatings = all.filter(({ weight, ratings: count }) => weight > 0 && count === 0);
  const uncoveredWeight = weightWithoutRatings.reduce((sum, { weight }) => sum + weight, 0);
  const mappedWeight = countedWeight + uncoveredWeight;
  const unmappedFirings = [...unmappedTriggers.values()].reduce((sum, count) => sum + count, 0);
  const byWeight = (left, right) => right.weight - left.weight || left.scenario.localeCompare(right.scenario, 'ru');
  const byName = (left, right) => left.localeCompare(right, 'ru');

  return {
    voc: countedWeight ? counted.reduce((sum, { weight, voc }) => sum + weight * voc, 0) / countedWeight : null,
    reason: hasScenarios ? null : NO_SCENARIOS,
     
    ratingsVoc: eligible.length ? eligible.reduce((sum, { mark }) => sum + mark, 0) / eligible.length : null,
    ratings: eligible.length,
    weight: countedWeight,
    scenarios: counted.map(({ scenario, product, weight, ratings: count, voc }) => ({
      scenario, product, weight, ratings: count, voc, weightShare: weight / countedWeight,
    })).sort(byWeight),
    coverage: {
      mappedWeight,
      uncoveredWeight,
      uncoveredWeightShare: mappedWeight ? uncoveredWeight / mappedWeight : null,
      weightWithoutRatings: weightWithoutRatings.map(({ scenario, product, weight }) => ({ scenario, product, weight })).sort(byWeight),
      ratedWithoutWeight: all.filter(({ weight, ratings: count }) => weight === 0 && count > 0)
        .map(({ scenario, product, ratings: count, voc }) => ({ scenario, product, ratings: count, voc }))
        .sort((left, right) => right.ratings - left.ratings || left.scenario.localeCompare(right.scenario, 'ru')),
       
      unmappedFirings,
      unmappedTriggers: [...unmappedTriggers].map(([trigger, count]) => ({ trigger, firings: count }))
        .sort((left, right) => right.firings - left.firings || left.trigger.localeCompare(right.trigger, 'ru')),
      scenariosWithSeveralProducts: all.filter(({ products }) => products.size > 1)
        .map(({ scenario, products }) => ({ scenario, products: [...products].sort(byName) })),
      ratingsWithoutScenario,
      firingsWithoutOs,
    },
  };
}
