import { describe, expect, it } from 'vitest';
import { hasProgress, isEqual, mergeProgress } from '../src/lib/mergeProgress.js';
import { packProgress, unpackProgress } from '../src/lib/packProgress.js';

const review = (lastAnsweredAt, stage = 'review') => ({ lastAnsweredAt, stage });

describe('mergeProgress', () => {
  it('keeps everything from both sides the first time', () => {
    const merged = mergeProgress(
      null,
      { completedGrammarIds: ['a', 'b'], studyLog: { '2026-12-01': 5 }, mistakesSeeded: false },
      { completedGrammarIds: ['b', 'c'], studyLog: { '2026-12-01': 8, '2026-12-02': 1 }, mistakesSeeded: true }
    );
    expect(merged.completedGrammarIds.sort()).toEqual(['a', 'b', 'c']);
    expect(merged.studyLog).toEqual({ '2026-12-01': 8, '2026-12-02': 1 });
    expect(merged.mistakesSeeded).toBe(true);
  });

  it('gives the same result when the same progress is merged twice', () => {
    const state = {
      completedPlanDays: [1, 2],
      studyLog: { '2026-12-01': 5 },
      vocabularyStats: { totalAnswered: 4, correctAnswers: 3, masteredWordIds: [], wordReview: { w: review(1) } }
    };
    expect(mergeProgress(null, state, structuredClone(state))).toEqual(state);
  });

  it('keeps an item removed on either device removed', () => {
    const base = { bookmarkedVocabIds: ['a', 'b', 'c'] };
    expect(
      mergeProgress(base, { bookmarkedVocabIds: ['b', 'c'] }, { bookmarkedVocabIds: ['a', 'b', 'd'] }).bookmarkedVocabIds
    ).toEqual(['b', 'd']);
  });

  it('adds up study done on two devices since they last matched', () => {
    const stats = (totalAnswered, correctAnswers) => ({ totalAnswered, correctAnswers, masteredWordIds: [], wordReview: {} });
    const merged = mergeProgress(
      { studyLog: { d: 10 }, vocabularyStats: stats(10, 5) },
      { studyLog: { d: 15 }, vocabularyStats: stats(13, 7) },
      { studyLog: { d: 12 }, vocabularyStats: stats(11, 6) }
    );
    expect(merged.studyLog).toEqual({ d: 17 });
    expect(merged.vocabularyStats).toMatchObject({ totalAnswered: 14, correctAnswers: 8 });
  });

  it('takes the newest review of a word and keeps the mastered list in step', () => {
    const stats = (wordReview, masteredWordIds) => ({ vocabularyStats: { wordReview, masteredWordIds } });
    const merged = mergeProgress(
      null,
      stats({ w: review(1, 'mastered'), x: review(9) }, ['w', 'old']),
      stats({ w: review(5, 'learning'), x: review(2) }, [])
    ).vocabularyStats;
    expect(merged.wordReview).toEqual({ w: review(5, 'learning'), x: review(9) });
    expect(merged.masteredWordIds).toEqual(['old']);
  });

  it('clears a reset on one device but keeps newer study from the other', () => {
    const base = { completedGrammarIds: ['a'], studyLog: { d1: 5 }, writingDrafts: { k: 'text' } };
    const remote = { completedGrammarIds: ['a', 'b'], studyLog: { d1: 5, d2: 3 }, writingDrafts: { k: 'text' } };
    expect(mergeProgress(base, { completedGrammarIds: [], studyLog: {}, writingDrafts: {} }, remote)).toEqual({
      completedGrammarIds: ['b'],
      studyLog: { d2: 3 },
      writingDrafts: {}
    });
  });

  it('keeps the longer draft and an edit over a deletion', () => {
    const merged = mergeProgress(
      { writingDrafts: { a: 'x', b: 'x' } },
      { writingDrafts: { a: 'x long', b: 'x edited' } },
      { writingDrafts: { a: 'x longer still' } }
    );
    expect(merged.writingDrafts).toEqual({ a: 'x longer still', b: 'x edited' });
  });

  it('joins test attempts newest first without repeats', () => {
    const attempt = (testId, completedAt) => ({ testId, completedAt, score: 50 });
    const merged = mergeProgress(
      null,
      { mockTestAttempts: [attempt('t1', '2026-12-03'), attempt('t1', '2026-12-01')] },
      { mockTestAttempts: [attempt('t2', '2026-12-02'), attempt('t1', '2026-12-01')] }
    );
    expect(merged.mockTestAttempts.map((item) => item.completedAt)).toEqual(['2026-12-03', '2026-12-02', '2026-12-01']);
  });

  it('carries fields this version does not know', () => {
    expect(mergeProgress(null, { a: [1] }, { futureField: { x: 1 } })).toEqual({ a: [1], futureField: { x: 1 } });
  });
});

describe('progress helpers', () => {
  it('knows an empty state from a used one', () => {
    expect(hasProgress({ completedGrammarIds: [], studyLog: {}, vocabularyStats: { totalAnswered: 0, masteredWordIds: [] } })).toBe(false);
    expect(hasProgress({ mistakesSeeded: true })).toBe(false);
    expect(hasProgress({ bookmarkedVocabIds: ['a'] })).toBe(true);
  });

  it('compares nested values', () => {
    expect(isEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBe(true);
    expect(isEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
  });

  it('packs a full vocabulary history well under the 1 MB limit and reads it back', async () => {
    const wordReview = Object.fromEntries(
      Array.from({ length: 6000 }, (_, i) => [
        `vocab-word-${i}`,
        { attempts: i % 9, correctAnswers: i % 7, wrongAnswers: i % 3, streak: i % 5, stage: 'review', lastAnsweredAt: 1.79e12 + i * 7919, dueAt: 1.79e12 + i * 104729 }
      ])
    );
    const state = { vocabularyStats: { wordReview }, writingDrafts: { a: '한국어 초안' } };
    const packed = await packProgress(state);
    expect(packed.length).toBeLessThan(400_000);
    expect(await unpackProgress(packed)).toEqual(state);
    expect(await unpackProgress(new TextEncoder().encode('{"a":1}'))).toEqual({ a: 1 });
  });
});
