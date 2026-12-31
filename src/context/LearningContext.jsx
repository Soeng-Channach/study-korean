import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { STORAGE_KEYS } from '../lib/constants';
import { deleteLearningState, readLearningState, writeLearningState } from '../lib/db';
import { hasProgress, mergeProgress } from '../lib/mergeProgress';
import { useProgressSync } from '../hooks/useProgressSync';
import { addPaperAttempt, applyResults, countOpenMistakes } from '../lib/results';
import { countMasteredWords, getVocabReview, nextVocabReview } from '../lib/spacedRepetition';
import { ACTIVITY_POINTS, addActivity } from '../lib/studyLog';

const initialState = {
  completedGrammarIds: [],
  bookmarkedGrammarIds: [],
  bookmarkedVocabIds: [],
  completedReadingIds: [],
  completedListeningIds: [],
  grammarCoreOverrides: {},
  vocabMeaningOverrides: {},
  vocabularyStats: {
    totalAnswered: 0,
    correctAnswers: 0,
    masteredWordIds: [],
    wordReview: {}
  },
  mockTestAttempts: [],
  // Checked reading and listening papers, newest first (see lib/results.js)
  paperAttempts: [],
  // Mistakes notebook, keyed by `${kind}:${questionId}`
  mistakes: {},
  // True once mistakes from mock tests taken before the notebook were added
  mistakesSeeded: false,
  studyLog: {},
  // 30-Day vocabulary plan
  knownPlanWordIds: [],
  completedPlanDays: [],
  planQuizBest: {},
  // TOPIK II writing practice: drafts keyed by `${setId}:${field}`
  writingDrafts: {},
  completedWritingIds: []
};

function normalizeLearningState(state, payload = {}) {
  return {
    ...state,
    ...payload,
    vocabularyStats: {
      ...state.vocabularyStats,
      ...(payload.vocabularyStats || {}),
      wordReview: payload.vocabularyStats?.wordReview || state.vocabularyStats.wordReview
    }
  };
}

function baseReducer(state, action) {
  switch (action.type) {
    case 'hydrate':
      return normalizeLearningState(initialState, action.payload);
    case 'merge-synced':
      return state === action.sent
        ? normalizeLearningState(initialState, action.saved)
        : normalizeLearningState(initialState, mergeProgress(action.sent, state, action.saved));
    case 'toggle-bookmark': {
      const exists = state.bookmarkedGrammarIds.includes(action.id);
      return {
        ...state,
        bookmarkedGrammarIds: exists
          ? state.bookmarkedGrammarIds.filter((id) => id !== action.id)
          : [...state.bookmarkedGrammarIds, action.id]
      };
    }
    case 'toggle-vocab-bookmark': {
      const list = state.bookmarkedVocabIds || [];
      const exists = list.includes(action.id);
      return {
        ...state,
        bookmarkedVocabIds: exists ? list.filter((id) => id !== action.id) : [...list, action.id]
      };
    }
    case 'complete-grammar':
      return {
        ...state,
        completedGrammarIds: state.completedGrammarIds.includes(action.id)
          ? state.completedGrammarIds
          : [...state.completedGrammarIds, action.id]
      };
    case 'complete-reading':
      return {
        ...state,
        completedReadingIds: state.completedReadingIds.includes(action.id)
          ? state.completedReadingIds
          : [...state.completedReadingIds, action.id]
      };
    case 'uncomplete-reading':
      return {
        ...state,
        completedReadingIds: state.completedReadingIds.filter((id) => id !== action.id)
      };
    case 'complete-listening': {
      const list = state.completedListeningIds || [];
      return {
        ...state,
        completedListeningIds: list.includes(action.id) ? list : [...list, action.id]
      };
    }
    case 'uncomplete-listening': {
      const list = state.completedListeningIds || [];
      return {
        ...state,
        completedListeningIds: list.filter((id) => id !== action.id)
      };
    }
    case 'record-vocab-answer': {
      const stats = state.vocabularyStats || initialState.vocabularyStats;
      const wordReview = stats.wordReview || {};
      const nextReview = nextVocabReview(wordReview[action.wordId], action.correct, action.answeredAt);
      const masteredSet = new Set(stats.masteredWordIds || []);
      if (nextReview.stage === 'mastered') masteredSet.add(action.wordId);
      else masteredSet.delete(action.wordId);

      return {
        ...state,
        vocabularyStats: {
          ...stats,
          totalAnswered: (stats.totalAnswered || 0) + 1,
          correctAnswers: (stats.correctAnswers || 0) + (action.correct ? 1 : 0),
          masteredWordIds: Array.from(masteredSet),
          wordReview: {
            ...wordReview,
            [action.wordId]: nextReview
          }
        }
      };
    }
    case 'record-test-attempt':
      return {
        ...state,
        mockTestAttempts: [action.attempt, ...state.mockTestAttempts].slice(0, 20),
        mistakes: applyResults(state.mistakes, {
          kind: action.kind,
          testId: action.attempt.testId,
          results: action.results,
          at: action.attempt.completedAt
        })
      };
    case 'record-paper-attempt':
      return {
        ...state,
        paperAttempts: addPaperAttempt(state.paperAttempts, action.attempt),
        mistakes: applyResults(state.mistakes, {
          kind: action.attempt.kind,
          testId: action.attempt.testId,
          results: action.results,
          at: action.attempt.completedAt
        })
      };
    case 'record-mistake-retry':
      return {
        ...state,
        mistakes: applyResults(state.mistakes, {
          kind: action.kind,
          testId: action.testId,
          results: [{ questionId: action.questionId, answer: action.answer, correct: action.correct }]
        })
      };
    case 'remove-mistakes': {
      const mistakes = { ...state.mistakes };
      action.keys.forEach((key) => delete mistakes[key]);
      return { ...state, mistakes };
    }
    // Entries already in the notebook are newer, so they win.
    case 'seed-mistakes':
      return state.mistakesSeeded
        ? state
        : { ...state, mistakes: { ...action.mistakes, ...state.mistakes }, mistakesSeeded: true };
    case 'update-grammar-meaning': {
      const trimmed = (action.coreMeaning || '').trim();
      if (!trimmed) return state;
      return {
        ...state,
        grammarCoreOverrides: {
          ...state.grammarCoreOverrides,
          [action.id]: trimmed
        }
      };
    }
    case 'reset-grammar-meaning': {
      if (!state.grammarCoreOverrides[action.id]) return state;
      const rest = { ...state.grammarCoreOverrides };
      delete rest[action.id];
      return { ...state, grammarCoreOverrides: rest };
    }
    case 'update-vocab-meaning': {
      const trimmed = (action.meaning || '').trim();
      if (!trimmed) return state;
      return {
        ...state,
        vocabMeaningOverrides: {
          ...(state.vocabMeaningOverrides || {}),
          [action.id]: trimmed
        }
      };
    }
    case 'reset-vocab-meaning': {
      const overrides = state.vocabMeaningOverrides || {};
      if (!overrides[action.id]) return state;
      const rest = { ...overrides };
      delete rest[action.id];
      return { ...state, vocabMeaningOverrides: rest };
    }
    case 'toggle-plan-word': {
      const known = state.knownPlanWordIds || [];
      return {
        ...state,
        knownPlanWordIds: known.includes(action.id) ? known.filter((id) => id !== action.id) : [...known, action.id]
      };
    }
    case 'set-plan-word-known': {
      const known = state.knownPlanWordIds || [];
      if (known.includes(action.id) === Boolean(action.known)) return state;
      return {
        ...state,
        knownPlanWordIds: action.known ? [...known, action.id] : known.filter((id) => id !== action.id)
      };
    }
    case 'complete-plan-day': {
      const days = state.completedPlanDays || [];
      return days.includes(action.id) ? state : { ...state, completedPlanDays: [...days, action.id] };
    }
    case 'uncomplete-plan-day':
      return { ...state, completedPlanDays: (state.completedPlanDays || []).filter((day) => day !== action.id) };
    case 'record-plan-quiz': {
      const best = state.planQuizBest || {};
      const previous = best[action.day];
      if (previous && previous.correct >= action.correct) return state;
      return { ...state, planQuizBest: { ...best, [action.day]: { correct: action.correct, total: action.total } } };
    }
    case 'save-writing-draft': {
      const drafts = { ...(state.writingDrafts || {}) };
      if (action.text) drafts[action.key] = action.text;
      else delete drafts[action.key];
      return { ...state, writingDrafts: drafts };
    }
    case 'clear-writing-drafts': {
      const drafts = Object.fromEntries(
        Object.entries(state.writingDrafts || {}).filter(([key]) => !key.startsWith(`${action.id}:`))
      );
      return { ...state, writingDrafts: drafts };
    }
    case 'complete-writing': {
      const ids = state.completedWritingIds || [];
      return ids.includes(action.id) ? state : { ...state, completedWritingIds: [...ids, action.id] };
    }
    case 'uncomplete-writing':
      return { ...state, completedWritingIds: (state.completedWritingIds || []).filter((id) => id !== action.id) };
    case 'reset-progress':
      return initialState;
    // Replaces everything with the progress read from a backup file.
    case 'import-progress':
      return normalizeLearningState(initialState, action.payload);
    default:
      return state;
  }
}

const COMPLETION_LISTS = {
  'complete-grammar': 'completedGrammarIds',
  'complete-reading': 'completedReadingIds',
  'complete-listening': 'completedListeningIds',
  'complete-plan-day': 'completedPlanDays',
  'complete-writing': 'completedWritingIds'
};

// Wraps the base reducer to log study points per day for streaks and the
// daily goal. Re-completing an already finished lesson earns nothing.
function learningReducer(state, action) {
  const next = baseReducer(state, action);
  const points = ACTIVITY_POINTS[action.type];
  if (!points) return next;
  const list = COMPLETION_LISTS[action.type];
  if (list && (state[list] || []).includes(action.id)) return next;
  return { ...next, studyLog: addActivity(state.studyLog, points, action.answeredAt) };
}

const LearningContext = createContext(null);

const NOT_SYNCED = { base: null, rev: null };

// Each account has its own copy on this device, apart from the progress of
// someone studying without an account. It is stored together with `synced`, the
// progress as last matched with the account, so the two always belong together.
const storageKey = (accountId) =>
  accountId ? `${STORAGE_KEYS.learningState}:${accountId}` : STORAGE_KEYS.learningState;

function wantsDeviceProgress() {
  try {
    return localStorage.getItem(STORAGE_KEYS.addDeviceProgress) === '1';
  } catch {
    return false;
  }
}

async function loadProgress(accountId) {
  const device = await readLearningState(STORAGE_KEYS.learningState, null);
  if (!accountId) return { state: device, synced: NOT_SYNCED, deviceProgress: device, added: false };
  const stored = await readLearningState(storageKey(accountId), null);
  const added = wantsDeviceProgress() && hasProgress(device);
  return {
    state: added ? mergeProgress(null, stored?.state, device) : stored?.state,
    synced: stored?.synced || NOT_SYNCED,
    deviceProgress: device,
    added
  };
}

export function LearningProvider({ children }) {
  const { account, logOut } = useAuth();
  const accountId = account?.id ?? null;
  const [state, dispatch] = useReducer(learningReducer, initialState);
  const [synced, setSynced] = useState(NOT_SYNCED);
  // Whose progress is in `state`; undefined until the first load.
  const [loadedFor, setLoadedFor] = useState(undefined);
  const isHydrated = loadedFor === accountId;
  // True while progress made without an account is on its way into this one.
  const addingDeviceProgress = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadProgress(accountId).then((loaded) => {
      if (cancelled) return;
      addingDeviceProgress.current = loaded.added;
      dispatch({ type: 'hydrate', payload: loaded.state || {} });
      setSynced(loaded.synced);
      setLoadedFor(accountId);
    });
    return () => {
      cancelled = true;
    };
  }, [accountId]);

  useEffect(() => {
    if (isHydrated) writeLearningState(storageKey(accountId), accountId ? { state, synced } : state);
  }, [accountId, isHydrated, state, synced]);

  const onSynced = useCallback((sent, saved) => {
    // Keeps what was studied while the save was on its way.
    dispatch({ type: 'merge-synced', sent, saved: saved.state });
    setSynced({ base: saved.state, rev: saved.rev });
    if (addingDeviceProgress.current) {
      // It is in the account now, so the next person on this device starts clean.
      addingDeviceProgress.current = false;
      localStorage.removeItem(STORAGE_KEYS.addDeviceProgress);
      deleteLearningState(STORAGE_KEYS.learningState).catch(() => {});
    }
  }, []);

  const { status: syncStatus, syncNow } = useProgressSync({ accountId, ready: isHydrated, state, synced, onSynced });

  // Removes the account's copy from this device once the account has it all.
  const leaveAccount = useCallback(
    async ({ saved }) => {
      await logOut();
      if (saved) await deleteLearningState(storageKey(accountId)).catch(() => {});
    },
    [accountId, logOut]
  );

  const value = useMemo(() => {
    return {
      state,
      isHydrated,
      syncStatus,
      syncNow,
      leaveAccount,
      openMistakeCount: countOpenMistakes(state.mistakes),
      masteredWordCount: countMasteredWords(state.vocabularyStats),
      dispatch,
      isGrammarBookmarked: (id) => state.bookmarkedGrammarIds.includes(id),
      isVocabBookmarked: (id) => (state.bookmarkedVocabIds || []).includes(id),
      isGrammarCompleted: (id) => state.completedGrammarIds.includes(id),
      isReadingCompleted: (id) => state.completedReadingIds.includes(id),
      isListeningCompleted: (id) => (state.completedListeningIds || []).includes(id),
      getGrammarCoreMeaning: (lesson) =>
        (lesson && state.grammarCoreOverrides[lesson.id]) || lesson?.coreMeaning,
      isGrammarMeaningEdited: (id) => Boolean(state.grammarCoreOverrides[id]),
      getVocabMeaning: (word) =>
        (word && (state.vocabMeaningOverrides || {})[word.id]) || word?.meaning,
      isVocabMeaningEdited: (id) => Boolean((state.vocabMeaningOverrides || {})[id]),
      getVocabReviewStatus: (word) => getVocabReview(word, state.vocabularyStats),
      isPlanWordKnown: (id) => (state.knownPlanWordIds || []).includes(id),
      isPlanDayCompleted: (day) => (state.completedPlanDays || []).includes(day),
      isWritingCompleted: (id) => (state.completedWritingIds || []).includes(id)
    };
  }, [isHydrated, leaveAccount, state, syncNow, syncStatus]);

  return <LearningContext.Provider value={value}>{children}</LearningContext.Provider>;
}

export function useLearning() {
  const context = useContext(LearningContext);
  if (!context) {
    throw new Error('useLearning must be used inside LearningProvider');
  }
  return context;
}
