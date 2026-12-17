


export const MARKS = [1, 2, 3, 4, 5];

 
export const LOW_MARK_MAX = 2;

export function voc(ratings) {
  if (ratings.length === 0) return null;
  return ratings.reduce((sum, { mark }) => sum + mark, 0) / ratings.length;
}

export function ratingCount(ratings) {
  return ratings.length;
}

export function lowRatingCount(ratings) {
  return ratings.filter(({ mark }) => mark <= LOW_MARK_MAX).length;
}

 
export function negativeFeedbackShare(ratings) {
  const negative = ratings.filter(({ mark }) => mark >= 1 && mark <= 3);
  if (negative.length === 0 || negative.some(({ has_feedback }) => typeof has_feedback !== 'boolean')) return null;
  return negative.filter(({ has_feedback }) => has_feedback === true).length * 100 / negative.length;
}



export function negativeFeedback(ratings) {
  const negative = ratings.filter(({ mark }) => mark >= 1 && mark <= 3);
  if (negative.some(({ has_feedback }) => typeof has_feedback !== 'boolean')) return { count: null, negative: negative.length, share: null };
  const count = negative.filter(({ has_feedback }) => has_feedback === true).length;
  return { count, negative: negative.length, share: negative.length ? (count * 100) / negative.length : null };
}

export function markDistribution(ratings) {
  const total = ratings.length;

  return MARKS.map((mark) => {
    const count = ratings.filter((rating) => rating.mark === mark).length;
    return { mark, count, share: total === 0 ? null : (count * 100) / total };
  });
}



export function deltaOf(current, previous) {
  if (current === null || previous === null) return null;
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null;
  return current - previous;
}

export function vocDelta(ratings, previousRatings) {
  return deltaOf(voc(ratings), voc(previousRatings));
}



export function trendOf(shownDelta) {
  if (shownDelta === null || shownDelta === undefined || !Number.isFinite(shownDelta)) return null;
  if (shownDelta > 0) return 'up';
  return shownDelta < 0 ? 'down' : 'flat';
}

export function groupBy(ratings, select) {
  const groups = new Map();

  for (const rating of ratings) {
    const key = select(rating);
    const group = groups.get(key);
    if (group) group.push(rating);
    else groups.set(key, [rating]);
  }

  return [...groups.entries()]
    .sort(([left], [right]) => compareKeys(left, right))
    .map(([key, grouped]) => ({ key, ratings: grouped }));
}

export function summarize(ratings) {
  const total = ratings.length;
  const fives = ratings.filter(({ mark }) => mark === 5).length;
  const lowCount = lowRatingCount(ratings);
   
  const oneToThree = ratings.filter(({ mark }) => mark >= 1 && mark <= 3).length;

  return {
    voc: voc(ratings),
    count: total,
    lowCount,
    shareLow: total === 0 ? null : (oneToThree * 100) / total,
    negativeFeedbackShare: negativeFeedbackShare(ratings),
    share5: total === 0 ? null : (fives * 100) / total,
  };
}

 
export function compareKeys(left, right) {
  if (typeof left === 'string' && typeof right === 'string') {
    return left.localeCompare(right, 'ru');
  }
  if (left < right) return -1;
  return left > right ? 1 : 0;
}
