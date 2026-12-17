


export const HOT_LEVEL = 0.5;
export const HOT_STEP_COUNT = 5;

 
export function hotStep(level) {
  if (!Number.isFinite(level) || level < HOT_LEVEL) return null;
  const width = (1 - HOT_LEVEL) / HOT_STEP_COUNT;
  const fromBottom = Math.min(HOT_STEP_COUNT - 1, Math.floor((level - HOT_LEVEL) / width + 1e-9));
  return HOT_STEP_COUNT - fromBottom;
}
