// Combines progress saved in two places (this device and the account) without
// losing either side. `base` is the progress as it was when both sides last
// matched, so an item removed on one device stays removed. With no base (the
// first time an account meets this device) nothing is ever dropped.

const ATTEMPT_LIMITS = { mockTestAttempts: 20 };
const PAPERS_KEPT = 10; // Same as ATTEMPTS_PER_PAPER in results.js

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

export function isEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, i) => isEqual(item, b[i]));
  if (isObject(a) && isObject(b)) {
    const keys = Object.keys(a).filter((key) => a[key] !== undefined);
    return (
      keys.length === Object.keys(b).filter((key) => b[key] !== undefined).length &&
      keys.every((key) => has(b, key) && isEqual(a[key], b[key]))
    );
  }
  return false;
}

// Lists of ids: keep everything either side has, minus what either side removed.
function mergeIds(base, local, remote) {
  const inBase = new Set(base || []);
  const inLocal = new Set(local);
  const inRemote = new Set(remote);
  return [...new Set([...local, ...remote])].filter((id) => !inBase.has(id) || (inLocal.has(id) && inRemote.has(id)));
}

// Keyed records: take the side that changed. `both` settles a key that was
// changed on both sides.
function mergeKeys(base, local, remote, both) {
  const from = base || {};
  const merged = {};
  for (const key of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    let value;
    if (isEqual(local[key], from[key])) value = remote[key];
    else if (isEqual(remote[key], from[key])) value = local[key];
    // Changed on one side and deleted on the other: keep the change.
    else if (local[key] === undefined || remote[key] === undefined) value = local[key] ?? remote[key];
    else value = isEqual(local[key], remote[key]) ? local[key] : both(local[key], remote[key], from[key]);
    if (value !== undefined) merged[key] = value;
  }
  return merged;
}

// Counters: add up what each side gained since the base. Without a base the
// two may count the same study twice, so the larger one is kept.
function mergeCount(local = 0, remote = 0, base) {
  if (base === undefined) return Math.max(local, remote);
  return Math.max(0, local + remote - base);
}

const attemptId = (attempt) => `${attempt.kind || ''}|${attempt.testId}|${attempt.completedAt}`;

function mergeAttempts(base, local, remote, field) {
  const byId = new Map([...remote, ...local].map((attempt) => [attemptId(attempt), attempt]));
  const kept = new Set(mergeIds((base || []).map(attemptId), local.map(attemptId), remote.map(attemptId)));
  const merged = [...byId]
    .filter(([id]) => kept.has(id))
    .map(([, attempt]) => attempt)
    .sort((a, b) => String(b.completedAt).localeCompare(String(a.completedAt)));
  if (ATTEMPT_LIMITS[field]) return merged.slice(0, ATTEMPT_LIMITS[field]);
  const perPaper = {};
  return merged.filter(({ kind, testId }) => {
    const key = `${kind}|${testId}`;
    perPaper[key] = (perPaper[key] || 0) + 1;
    return perPaper[key] <= PAPERS_KEPT;
  });
}

const mistakeTime = (mistake) => [mistake.lastWrongAt, mistake.fixedAt].filter(Boolean).sort().pop() || '';

const settle = {
  studyLog: (local, remote, base) => mergeCount(local, remote, base),
  mistakes: (local, remote) => (mistakeTime(remote) > mistakeTime(local) ? remote : local),
  planQuizBest: (local, remote) => (remote.correct > local.correct ? remote : local),
  // Never throw away the longer piece of writing.
  writingDrafts: (local, remote) => (remote.length > local.length ? remote : local),
  wordReview: (local, remote) => ((remote.lastAnsweredAt || 0) > (local.lastAnsweredAt || 0) ? remote : local)
};

function mergeVocabularyStats(base, local, remote) {
  const wordReview = mergeKeys(base?.wordReview, local.wordReview || {}, remote.wordReview || {}, settle.wordReview);
  const mastered = mergeIds(base?.masteredWordIds, local.masteredWordIds || [], remote.masteredWordIds || []);
  return {
    ...remote,
    ...local,
    totalAnswered: mergeCount(local.totalAnswered, remote.totalAnswered, base?.totalAnswered),
    correctAnswers: mergeCount(local.correctAnswers, remote.correctAnswers, base?.correctAnswers),
    // The review record decides; ids without one were mastered before it existed.
    masteredWordIds: mastered.filter((id) => !wordReview[id] || wordReview[id].stage === 'mastered'),
    wordReview
  };
}

function mergeField(field, base, local, remote) {
  if (remote === undefined) return local;
  if (local === undefined) return remote;
  if (isEqual(local, remote)) return local;
  if (field === 'vocabularyStats') return mergeVocabularyStats(base, local, remote);
  if (field === 'mockTestAttempts' || field === 'paperAttempts') return mergeAttempts(base, local, remote, field);
  if (Array.isArray(local) && Array.isArray(remote)) return mergeIds(base, local, remote);
  if (isObject(local) && isObject(remote)) return mergeKeys(base, local, remote, settle[field] || ((mine) => mine));
  if (typeof local === 'boolean') return local || remote;
  return isEqual(local, base) ? remote : local;
}

export function mergeProgress(base, local, remote) {
  if (!remote) return local;
  if (!local) return remote;
  const merged = {};
  // Fields this version does not know are carried along, so an older copy of
  // the app never erases what a newer one saved.
  for (const field of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    merged[field] = mergeField(field, base?.[field], local[field], remote[field]);
  }
  return merged;
}

// True when there is any study worth keeping.
export function hasProgress(state) {
  if (!state) return false;
  return Object.entries(state).some(([field, value]) => {
    if (field === 'vocabularyStats') return Boolean(value?.totalAnswered || value?.masteredWordIds?.length);
    if (Array.isArray(value)) return value.length > 0;
    return isObject(value) && Object.keys(value).length > 0;
  });
}
