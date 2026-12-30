import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useLearning } from '../context/LearningContext';
import { attemptsFor, gradeAnswers } from '../lib/results';

// Saves each checked reading or listening paper and brings the last result back
// when the paper is opened again. `onRestore` gets the attempt to show, or null
// for a paper with no saved result.
export function usePaperAttempts({ kind, test, questions, isCorrect, isAnswered, onRestore }) {
  const { state, isHydrated, dispatch } = useLearning();
  const location = useLocation();
  const attempts = useMemo(
    () => attemptsFor(state.paperAttempts, kind, test?.id),
    [state.paperAttempts, kind, test?.id]
  );
  const [viewedAt, setViewedAt] = useState(null);

  const viewAttempt = (attempt) => {
    setViewedAt(attempt?.completedAt ?? null);
    onRestore(attempt);
  };

  // Only on opening a paper: a later check or "Try again" must not be undone.
  useEffect(() => {
    if (!isHydrated || !test) return;
    const wanted = location.state?.attemptAt;
    viewAttempt(attempts.find((item) => item.completedAt === wanted) || attempts[0] || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHydrated, test?.id]);

  const saveAttempt = useCallback(
    (answers, timeExpired) => {
      const correct = questions.filter((question) => isCorrect(question, answers[question.id])).length;
      const attempt = {
        kind,
        testId: test.id,
        title: test.title,
        score: Math.round((correct / questions.length) * 100),
        correct,
        total: questions.length,
        completedAt: new Date().toISOString(),
        timeExpired,
        answers: { ...answers }
      };
      setViewedAt(attempt.completedAt);
      dispatch({
        type: 'record-paper-attempt',
        attempt,
        results: gradeAnswers(questions, answers, isCorrect, isAnswered)
      });
    },
    [dispatch, isAnswered, isCorrect, kind, questions, test]
  );

  return { attempts, viewedAt, saveAttempt, viewAttempt };
}
