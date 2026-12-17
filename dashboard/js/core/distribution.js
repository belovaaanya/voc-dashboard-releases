import { markDistribution } from './metrics.js';
import { roundShares } from './round.js';

 
export function distributionForDisplay(ratings) {
  const exact = markDistribution(ratings);
  const shares = roundShares(
    exact.map(({ share }) => share),
    exact.map(({ mark }) => mark),
  );

  return exact.map(({ mark, count }, index) => ({ mark, count, share: shares[index] }));
}
