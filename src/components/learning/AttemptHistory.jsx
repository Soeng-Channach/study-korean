import clsx from 'clsx';
import { NotebookPen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLearning } from '../../context/LearningContext';
import Card from '../ui/Card';

const formatDate = (value) =>
  new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value));

// Saved results of one reading or listening paper; tap one to see its answers.
export default function AttemptHistory({ attempts, viewedAt, onView }) {
  const { openMistakeCount } = useLearning();
  if (!attempts.length) return null;
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="text-sm font-bold text-slate-950 dark:text-white">Saved results</h2>
        {openMistakeCount > 0 ? (
          <Link
            to="/mistakes"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-200"
          >
            <NotebookPen size={15} aria-hidden="true" /> Mistakes notebook ({openMistakeCount})
          </Link>
        ) : null}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {attempts.map((attempt) => {
          const active = attempt.completedAt === viewedAt;
          return (
            <button
              key={attempt.completedAt}
              type="button"
              aria-pressed={active}
              onClick={() => onView(attempt)}
              className={clsx(
                'rounded-xl border px-3 py-1.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                active
                  ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/15'
                  : 'border-slate-200 hover:border-brand-200 hover:bg-brand-50/40 dark:border-slate-700 dark:hover:bg-slate-800'
              )}
            >
              <span className="block text-sm font-bold tabular-nums text-slate-950 dark:text-white">
                {attempt.correct} / {attempt.total} · {attempt.score}%
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                {formatDate(attempt.completedAt)}
                {attempt.timeExpired ? ' · time expired' : ''}
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
