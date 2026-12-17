

import { DIMENSIONS } from '../core/dimensions.js';
import { CATEGORY_CUT, versionRowKey } from '../core/antidrivers.js';
import { isIsoDate } from '../core/dates.js';

const DRIVER_CUTS = ['trigger', 'product', CATEGORY_CUT.key, 'app_version'];
const cuts = new Map([...DIMENSIONS, CATEGORY_CUT].map((dimension) => [dimension.key, dimension]));

export function normalizeDriver(value) {
  if (!value || !DRIVER_CUTS.includes(value.cut) || typeof value.key !== 'string' || !value.key.trim()) return null;
  const driver = { cut: value.cut, key: value.key };
  if (isIsoDate(value.from) && isIsoDate(value.to) && value.from <= value.to) {
    driver.from = value.from;
    driver.to = value.to;
  }
  return driver;
}

 
export function driverMatches(row, driver, reference) {
  if (driver.from && (row.appeal_date < driver.from || row.appeal_date > driver.to)) return false;
  if (driver.cut === 'app_version') return versionRowKey(row) === driver.key;
  return cuts.get(driver.cut).values(row, reference).includes(driver.key);
}

export function driverRows(rows, driver, reference) {
  return driver ? rows.filter((row) => driverMatches(row, driver, reference)) : rows;
}
