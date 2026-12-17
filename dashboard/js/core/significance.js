


 
export function benjaminiHochberg(pValues, alpha) {
  const sorted = [...pValues].sort((left, right) => left - right);
  let threshold = -1;
  sorted.forEach((p, rank) => { if (p <= ((rank + 1) / sorted.length) * alpha) threshold = p; });
  return threshold;
}

 
export function normalTail(z) {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erfc = poly * Math.exp(-x * x);
  return z >= 0 ? erfc / 2 : 1 - erfc / 2;
}

 
export function studentTail(t, freedom) {
  const z = ((8 * freedom + 1) / (8 * freedom + 3)) * Math.sqrt(freedom * Math.log1p((t * t) / freedom));
  return normalTail(t < 0 ? -z : z);
}
