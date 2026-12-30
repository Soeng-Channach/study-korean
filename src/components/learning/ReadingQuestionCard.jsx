import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { isOrderingQuestion } from '../../lib/readingAnswers';
import Card from '../ui/Card';
import ClauseOrderAnswer from './ClauseOrderAnswer';
import { GroupInstruction, OptionButton, PassageBox, questionCardClass, QuestionHeader } from './PaperQuestion';

function renderPassageContent(value) {
  const source = String(value || "");
  const nodes = [];
  const tokenPattern = /<br\s*\/?>|<span\s+class=(["'])underline\1>|<\/span>/gi;
  let cursor = 0;
  let underline = false;

  source.replace(tokenPattern, (match, _quote, offset) => {
    const text = source.slice(cursor, offset);
    if (text) {
      nodes.push(
        underline ? (
          <span key={nodes.length} className="underline decoration-2 underline-offset-4">
            {text}
          </span>
        ) : (
          text
        )
      );
    }

    if (/^<br/i.test(match)) {
      nodes.push(<br key={nodes.length} />);
    } else {
      underline = !match.startsWith("</");
    }

    cursor = offset + match.length;
    return match;
  });

  const remainingText = source.slice(cursor);
  if (remainingText) {
    nodes.push(
      underline ? (
        <span key={nodes.length} className="underline decoration-2 underline-offset-4">
          {remainingText}
        </span>
      ) : (
        remainingText
      )
    );
  }

  return nodes;
}

const NOTICE_PATTERN = /^\s*NOTICE:[^\n]*\n?/;
function Passage({ value }) {
  const notice = value.match(NOTICE_PATTERN);
  const body = notice ? value.slice(notice[0].length) : value;
  return (
    <PassageBox>
      {notice ? (
        <p className="mb-2 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs leading-5 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-100">
          Model text: this passage was not released officially, so the source site wrote a sample text for the scenario.
        </p>
      ) : null}
      <p className="whitespace-pre-line">{renderPassageContent(body)}</p>
    </PassageBox>
  );
}

function StimulusImage({ src, alt }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <p className="flex h-32 flex-col items-center justify-center gap-1 text-sm text-slate-500 dark:text-slate-400">
        <ImageOff size={22} aria-hidden="true" />
        The picture could not load. Check your connection and reopen this test.
      </p>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className="mx-auto max-h-[32rem] w-auto max-w-full rounded-md object-contain"
    />
  );
}

// The points already show in the pill, so drop a trailing "(2점)" from the question line.
function stripPoints(text) {
  return String(text || '').replace(/\s*\(\s*\d+\s*점\s*\)\s*$/, '');
}

// One TOPIK reading question, used by the test page and the mistakes notebook.
export default function ReadingQuestionCard({ question, fallbackPassage, fallbackNumber, sharedWith, sameGroup, revealed, selected, onSelect }) {
  const questionNumber = question.questionNumber || fallbackNumber;
  const points = question.points || 2;
  const instruction =
    question.instruction || `※ [${questionNumber}]( )에 들어갈 말로 가장 알맞은 것을 고르십시오. (각 ${points}점)`;
  const passage = isOrderingQuestion(question) ? null : question.passage || fallbackPassage;
  // The second question of a pair repeats the passage it shares with the one above.
  // The group line is shown once, on the first question of its group.
  const showGroupInstruction = !sharedWith && !sameGroup;

  return (
    <Card id={`q-${questionNumber}`} className={questionCardClass}>
      {showGroupInstruction ? <GroupInstruction>{instruction}</GroupInstruction> : null}
      <QuestionHeader number={questionNumber} points={points}>
        {stripPoints(question.question)}
      </QuestionHeader>

      {question.image ? (
        <div className="mt-4 rounded-md border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
          <StimulusImage src={question.image} alt={`Question ${questionNumber} stimulus`} />
        </div>
      ) : null}

      {passage && sharedWith && !passage.includes('underline') ? (
        <details className="group mt-3 rounded-md border border-slate-200 dark:border-slate-700">
          <summary className="cursor-pointer select-none px-3.5 py-2 text-sm font-semibold text-brand-700 dark:text-brand-100">
            Same passage as Q{sharedWith} <span className="font-normal text-slate-500 group-open:hidden dark:text-slate-400">· tap to show</span>
          </summary>
          <div className="px-1 pb-1">
            <Passage value={passage} />
          </div>
        </details>
      ) : passage ? (
        <Passage value={passage} />
      ) : null}

      {isOrderingQuestion(question) ? (
        <ClauseOrderAnswer question={question} placed={selected} revealed={revealed} onChange={onSelect} />
      ) : (
        <div className="mt-3.5 space-y-2.5">
          {question.options.map((option, index) => (
            <OptionButton
              key={option}
              index={index}
              selected={selected === index}
              correct={question.answer === index}
              revealed={revealed}
              onSelect={onSelect}
            >
              {option}
            </OptionButton>
          ))}
        </div>
      )}

      {revealed ? (
        <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          {question.explanation}
        </p>
      ) : null}
    </Card>
  );
}
