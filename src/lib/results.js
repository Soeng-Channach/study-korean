// Saved results of the past papers, and the mistakes notebook built from them.
//
//  - A paper attempt is one checked reading or listening test, with the answers.
//  - A mistake is one question answered wrong, keyed by `${kind}:${questionId}`.
//    Answering it right later sets `fixedAt`; missing it again clears that.
//    Kinds: 'reading', 'listening', 'grammar' and 'vocabulary' (mock tests).

export const ATTEMPTS_PER_PAPER = 10;

export function addPaperAttempt(attempts = [], attempt) {
  let kept = 0;
  return [attempt, ...attempts].filter((item) => {
    if (item.kind !== attempt.kind || item.testId !== attempt.testId) return true;
    kept += 1;
    return kept <= ATTEMPTS_PER_PAPER;
  });
}

// Newest first.
export function attemptsFor(attempts = [], kind, testId) {
  return attempts.filter((item) => item.kind === kind && item.testId === testId);
}

// { testId: best score in percent } for one kind of paper.
export function bestScores(attempts = [], kind) {
  const best = {};
  for (const item of attempts) {
    if (item.kind === kind) best[item.testId] = Math.max(best[item.testId] ?? 0, item.score);
  }
  return best;
}

export function mistakeKey(kind, questionId) {
  return `${kind}:${questionId}`;
}

// Results for the questions that were answered. Blanks are left out: the
// notebook is for wrong answers, not for questions never attempted.
export function gradeAnswers(questions, answers, isCorrect, isAnswered = (_q, value) => value !== undefined) {
  return questions
    .filter((question) => isAnswered(question, answers[question.id]))
    .map((question) => ({
      questionId: question.id,
      answer: answers[question.id],
      correct: isCorrect(question, answers[question.id])
    }));
}

export function applyResults(mistakes = {}, { kind, testId, results = [], at = new Date().toISOString() }) {
  if (!results.length) return mistakes;
  const next = { ...mistakes };
  for (const { questionId, answer, correct } of results) {
    const key = mistakeKey(kind, questionId);
    const previous = next[key];
    if (!correct) {
      next[key] = {
        kind,
        testId,
        questionId,
        lastAnswer: answer,
        wrongCount: (previous?.wrongCount || 0) + 1,
        lastWrongAt: at
      };
    } else if (previous && !previous.fixedAt) {
      next[key] = { ...previous, fixedAt: at };
    }
  }
  return next;
}

export function isOpenMistake(mistake) {
  return Boolean(mistake) && !mistake.fixedAt;
}

export function countOpenMistakes(mistakes = {}) {
  return Object.values(mistakes).filter(isOpenMistake).length;
}

// Mistakes still open in the mock tests taken before the notebook existed.
// `attempts` is newest first, as saved.
export function mistakesFromMockAttempts(attempts = [], tests = []) {
  const byId = new Map(tests.map((test) => [test.id, test]));
  let found = {};
  for (const attempt of [...attempts].reverse()) {
    const test = byId.get(attempt.testId);
    if (!test || !attempt.answers) continue;
    found = applyResults(found, {
      kind: test.type,
      testId: test.id,
      results: gradeAnswers(
        test.sections.flatMap((section) => section.questions),
        attempt.answers,
        (question, value) => value === question.answer
      ),
      at: attempt.completedAt
    });
  }
  return Object.fromEntries(Object.entries(found).filter(([, mistake]) => isOpenMistake(mistake)));
}
