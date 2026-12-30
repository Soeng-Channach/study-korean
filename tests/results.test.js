import { describe, expect, it } from 'vitest';
import { createBackup, parseBackup } from '../src/lib/backup.js';
import { isAnswerCorrect, isAnswered } from '../src/lib/readingAnswers.js';
import {
  addPaperAttempt,
  applyResults,
  ATTEMPTS_PER_PAPER,
  attemptsFor,
  bestScores,
  countOpenMistakes,
  gradeAnswers,
  mistakesFromMockAttempts
} from '../src/lib/results.js';

const attempt = (kind, testId, score, n = 0) => ({ kind, testId, score, completedAt: `2026-12-01T00:00:${String(n).padStart(2, '0')}Z` });
const result = (questionId, correct, answer = 0) => ({ questionId, correct, answer });

describe('paper attempts', () => {
  it('keeps the newest attempts of a paper without dropping other papers', () => {
    let list = addPaperAttempt([], attempt('listening', 'a', 50));
    for (let n = 0; n < ATTEMPTS_PER_PAPER + 3; n += 1) list = addPaperAttempt(list, attempt('reading', 'a', n, n));
    const reading = attemptsFor(list, 'reading', 'a');
    expect(reading).toHaveLength(ATTEMPTS_PER_PAPER);
    expect(reading[0].score).toBe(ATTEMPTS_PER_PAPER + 2);
    expect(attemptsFor(list, 'listening', 'a')).toHaveLength(1);
  });

  it('finds the best score per paper, including zero', () => {
    const list = [attempt('reading', 'a', 40), attempt('reading', 'a', 70), attempt('reading', 'b', 0), attempt('listening', 'a', 90)];
    expect(bestScores(list, 'reading')).toEqual({ a: 70, b: 0 });
  });
});

describe('mistakes', () => {
  it('grades answered questions only, including unfinished clause ordering', () => {
    const questions = [
      { id: 'q1', answer: 0 },
      { id: 'q2', answer: 1 },
      { id: 'q3', answer: 1 },
      { id: 'q4', clauses: [{ label: '가' }, { label: '나' }], correctOrder: ['나', '가'] }
    ];
    const graded = gradeAnswers(questions, { q1: 0, q2: 0, q4: ['나'] }, isAnswerCorrect, isAnswered);
    expect(graded).toEqual([result('q1', true, 0), result('q2', false, 0)]);
  });

  it('adds wrong answers, fixes them when right, and reopens them when missed again', () => {
    const apply = (state, correct, at) => applyResults(state, { kind: 'reading', testId: 't', results: [result('q', correct, 2)], at });
    let state = apply({}, true, '1');
    expect(state).toEqual({});
    state = apply(state, false, '2');
    expect(state['reading:q']).toMatchObject({ wrongCount: 1, lastAnswer: 2, lastWrongAt: '2' });
    state = apply(state, true, '3');
    expect(countOpenMistakes(state)).toBe(0);
    expect(state['reading:q'].fixedAt).toBe('3');
    state = apply(state, false, '4');
    expect(countOpenMistakes(state)).toBe(1);
    expect(state['reading:q'].wrongCount).toBe(2);
  });

  it('collects what is still wrong from earlier mock tests', () => {
    const tests = [{ id: 't', type: 'grammar', sections: [{ questions: [{ id: 'q1', answer: 0 }, { id: 'q2', answer: 0 }] }] }];
    const attempts = [
      { testId: 't', completedAt: '2', answers: { q1: 0, q2: 1 } },
      { testId: 't', completedAt: '1', answers: { q1: 1, q2: 1 } },
      { testId: 'gone', completedAt: '0', answers: { x: 1 } },
      { testId: 't', completedAt: '0' }
    ];
    const found = mistakesFromMockAttempts(attempts, tests);
    expect(Object.keys(found)).toEqual(['grammar:q2']);
    expect(found['grammar:q2'].wrongCount).toBe(2);
  });

  it('is part of the backup', () => {
    const state = {
      paperAttempts: [attempt('reading', 'a', 40)],
      mistakes: applyResults({}, { kind: 'reading', testId: 'a', results: [result('q', false)], at: '1' }),
      mistakesSeeded: true
    };
    expect(parseBackup(JSON.stringify(createBackup(state)))).toEqual(state);
  });
});
