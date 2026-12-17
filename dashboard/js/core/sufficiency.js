


import { voc } from './metrics.js';

 
export const MINIMUM_RATINGS = 400;

export function sampleSufficiency(ratings, minimumRatings = MINIMUM_RATINGS) {
  const n = ratings.length;
  return { n, mean: voc(ratings), minimumRatings, sufficient: n >= minimumRatings };
}
