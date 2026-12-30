import clsx from 'clsx';
import { CheckCircle2, NotebookPen, RotateCcw, Trash2, XCircle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ListeningQuestionCard from '../../components/learning/ListeningQuestionCard';
import QuizOption from '../../components/learning/QuizOption';
import ReadingQuestionCard from '../../components/learning/ReadingQuestionCard';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import { useLearning } from '../../context/LearningContext';
import { listeningTests } from '../../data/listening';
import { mockTests } from '../../data/mockTests';
import { readings } from '../../data/reading';
import { usePageMeta } from '../../hooks/usePageMeta';
import { isAnswerCorrect, isAnswered, isOrderingQuestion } from '../../lib/readingAnswers';
import { isOpenMistake, mistakesFromMockAttempts } from '../../lib/results';

const PAGE_SIZE = 20;
const KINDS = [
  { value: 'all', label: 'All' },
  { value: 'reading', label: 'Reading' },
  { value: 'listening', label: 'Listening' },
  { value: 'grammar', label: 'Grammar' },
  { value: 'vocabulary', label: 'Vocabulary' }
];

const TESTS = { reading: readings, listening: listeningTests, grammar: mockTests, vocabulary: mockTests };

function findQuestion({ kind, testId, questionId }) {
  const test = TESTS[kind]?.find((item) => item.id === testId);
  const questions = test?.questions || test?.sections?.flatMap((section) => section.questions) || [];
  const index = questions.findIndex((item) => item.id === questionId);
  return index === -1 ? null : { test, question: questions[index], number: index + 1 };
}

const testPath = (kind, testId) => (kind === 'reading' || kind === 'listening' ? `/${kind}/${testId}` : `/mock-tests/${testId}`);

function MockQuestionCard({ question, selected, revealed, onSelect }) {
  return (
    <Card className="p-4 sm:p-5">
      <h3 className="text-sm font-bold leading-6 text-slate-950 [overflow-wrap:anywhere] dark:text-white sm:text-base">
        {question.prompt}
      </h3>
      <div className="mt-3 space-y-2.5">
        {question.options.map((option, index) => (
          <QuizOption
            key={option}
            option={option}
            index={index}
            selected={selected === index}
            correct={revealed && question.answer === index}
            revealed={revealed}
            onClick={() => {
              if (!revealed) onSelect(index);
            }}
          />
        ))}
      </div>
    </Card>
  );
}

// The recordings cover a whole paper, so the transcript is offered as well.
function ListeningSource({ test, question, revealed }) {
  return (
    <div className="mb-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-sm dark:border-slate-800 dark:bg-slate-900">
      <audio className="w-full" src={test.audioSrc} controls preload="none" />
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        This is the recording of the whole test. Move to question {question.questionNumber}, or read the transcript.
      </p>
      {question.transcript && !revealed ? (
        <details className="mt-2">
          <summary className="cursor-pointer font-semibold text-brand-700 dark:text-brand-100">Read the transcript</summary>
          <p className="mt-2 whitespace-pre-line leading-6 text-slate-700 dark:text-slate-200">{question.transcript}</p>
        </details>
      ) : null}
    </div>
  );
}

function MistakeItem({ mistake, source, onAnswer, onRemove }) {
  const { kind, testId, wrongCount } = mistake;
  const { test, question, number } = source;
  const [draft, setDraft] = useState(undefined);
  const [revealed, setRevealed] = useState(false);
  const ordering = isOrderingQuestion(question);
  const correct = revealed && isAnswerCorrect(question, draft);

  const check = (answer) => {
    setRevealed(true);
    onAnswer(answer, isAnswerCorrect(question, answer));
  };
  const select = (answer) => {
    setDraft(answer);
    // Clause ordering is built up tap by tap, so it waits for the Check button.
    if (!ordering) check(answer);
  };
  const cardProps = { question, selected: draft, revealed, onSelect: select };

  return (
    <li>
      <div className="mb-1.5 flex items-center gap-2 px-1 text-xs text-slate-500 dark:text-slate-400">
        <Link
          to={testPath(kind, testId)}
          className="min-w-0 truncate font-semibold text-slate-600 hover:text-brand-700 dark:text-slate-300 dark:hover:text-brand-100"
        >
          {test.title}
        </Link>
        <span className="shrink-0">· missed {wrongCount}×</span>
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove from notebook"
          title="Remove from notebook"
          className="ml-auto shrink-0 rounded-full p-1.5 transition hover:bg-slate-100 hover:text-coral-600 dark:hover:bg-slate-800"
        >
          <Trash2 size={14} aria-hidden="true" />
        </button>
      </div>

      {kind === 'listening' ? <ListeningSource test={test} question={question} revealed={revealed} /> : null}
      {kind === 'reading' ? (
        <ReadingQuestionCard {...cardProps} fallbackPassage={test.passage} fallbackNumber={number} />
      ) : kind === 'listening' ? (
        <ListeningQuestionCard {...cardProps} showInstruction />
      ) : (
        <MockQuestionCard {...cardProps} />
      )}

      {ordering && !revealed ? (
        <Button className="mt-2" disabled={!isAnswered(question, draft)} onClick={() => check(draft)}>
          Check
        </Button>
      ) : null}
      {revealed ? (
        <div role="status" className="mt-2 flex items-center justify-between gap-3 px-1">
          <p
            className={clsx(
              'inline-flex items-center gap-1.5 text-sm font-semibold',
              correct ? 'text-mint-700 dark:text-mint-100' : 'text-coral-700 dark:text-coral-100'
            )}
          >
            {correct ? <CheckCircle2 size={16} aria-hidden="true" /> : <XCircle size={16} aria-hidden="true" />}
            {correct ? 'Correct. Moved to Fixed.' : 'Not yet. It stays in your notebook.'}
          </p>
          {!correct ? (
            <Button
              variant="secondary"
              icon={RotateCcw}
              onClick={() => {
                setDraft(undefined);
                setRevealed(false);
              }}
            >
              Try again
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export default function MistakesPage() {
  usePageMeta('Mistakes notebook', 'Retry the questions you answered wrong in reading, listening and mock tests.');
  const { state, isHydrated, dispatch } = useLearning();
  const { mistakes, mistakesSeeded, mockTestAttempts } = state;
  const [tab, setTab] = useState('open');
  const [kind, setKind] = useState('all');
  const [limit, setLimit] = useState(PAGE_SIZE);

  // First visit: bring in mistakes from mock tests taken before the notebook existed.
  useEffect(() => {
    if (!isHydrated || mistakesSeeded) return;
    dispatch({ type: 'seed-mistakes', mistakes: mistakesFromMockAttempts(mockTestAttempts, mockTests) });
  }, [dispatch, isHydrated, mistakesSeeded, mockTestAttempts]);

  const sources = useMemo(
    () => new Map(Object.entries(mistakes).map(([key, mistake]) => [key, findQuestion(mistake)])),
    [mistakes]
  );
  const missingKeys = [...sources].filter(([, source]) => !source).map(([key]) => key);
  const inTab = (mistake) => isOpenMistake(mistake) === (tab === 'open');
  const usable = Object.entries(mistakes).filter(([key]) => sources.get(key));
  const openCount = usable.filter(([, mistake]) => isOpenMistake(mistake)).length;
  const counts = { all: 0 };
  usable.forEach(([, mistake]) => {
    if (!inTab(mistake)) return;
    counts.all += 1;
    counts[mistake.kind] = (counts[mistake.kind] || 0) + 1;
  });

  // The list is fixed when a tab or filter is opened, so a question stays in
  // place with its explanation after it is answered.
  const listKeys = useMemo(
    () =>
      usable
        .filter(([, mistake]) => inTab(mistake) && (kind === 'all' || mistake.kind === kind))
        .sort(([, a], [, b]) => b.lastWrongAt.localeCompare(a.lastWrongAt))
        .map(([key]) => key),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tab, kind, isHydrated, mistakesSeeded]
  );
  const visibleKeys = listKeys.filter((key) => sources.get(key));

  const show = (nextTab, nextKind) => {
    setTab(nextTab);
    setKind(nextKind);
    setLimit(PAGE_SIZE);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-slate-950 dark:text-white">Mistakes notebook</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Wrong answers from your reading, listening and mock tests. Answer one correctly to move it to Fixed.
        </p>
      </div>

      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900 sm:w-72">
          {[
            ['open', 'To retry', openCount],
            ['fixed', 'Fixed', usable.length - openCount]
          ].map(([value, label, count]) => (
            <button
              key={value}
              type="button"
              aria-pressed={tab === value}
              onClick={() => show(value, 'all')}
              className={clsx(
                'h-8 rounded-lg px-4 text-[13px] font-semibold transition',
                tab === value
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
              )}
            >
              {label} · {count}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by section">
          {KINDS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={kind === value}
              onClick={() => show(tab, value)}
              className={clsx(
                'rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition',
                kind === value
                  ? 'bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-100 dark:ring-brand-500/40'
                  : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
              )}
            >
              {label} {counts[value] || 0}
            </button>
          ))}
        </div>
      </div>

      {missingKeys.length ? (
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-slate-500 dark:text-slate-400">
          {missingKeys.length} saved question{missingKeys.length === 1 ? ' is' : 's are'} no longer in the app.
          <button
            type="button"
            className="font-semibold text-brand-600 dark:text-brand-200"
            onClick={() => dispatch({ type: 'remove-mistakes', keys: missingKeys })}
          >
            Remove
          </button>
        </p>
      ) : null}

      {visibleKeys.length ? (
        <ul className="space-y-6" key={`${tab}-${kind}`}>
          {visibleKeys.slice(0, limit).map((key) => (
            <MistakeItem
              key={key}
              mistake={mistakes[key]}
              source={sources.get(key)}
              onAnswer={(answer, correct) => {
                const { kind: mistakeKind, testId, questionId } = mistakes[key];
                dispatch({ type: 'record-mistake-retry', kind: mistakeKind, testId, questionId, answer, correct });
              }}
              onRemove={() => dispatch({ type: 'remove-mistakes', keys: [key] })}
            />
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={NotebookPen}
          title={tab === 'open' ? 'No mistakes to retry' : 'Nothing fixed yet'}
          message={
            tab === 'open'
              ? 'When you check a reading, listening or mock test, the questions you got wrong appear here.'
              : 'Questions you retry and answer correctly appear here.'
          }
          action={tab === 'open' ? { to: '/mock-tests', label: 'Take a test' } : undefined}
        />
      )}
      {visibleKeys.length > limit ? (
        <Button variant="secondary" className="w-full" onClick={() => setLimit((value) => value + PAGE_SIZE)}>
          Show {Math.min(PAGE_SIZE, visibleKeys.length - limit)} more
        </Button>
      ) : null}
    </div>
  );
}
