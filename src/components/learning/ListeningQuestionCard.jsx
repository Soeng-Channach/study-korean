import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import Card from '../ui/Card';
import { GroupInstruction, OptionButton, PassageBox, questionCardClass, QuestionHeader } from './PaperQuestion';

function OptionImage({ src, index }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="flex h-28 w-full flex-col items-center justify-center gap-1 rounded-md bg-slate-100 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
        <ImageOff size={20} aria-hidden="true" />
        Picture {index + 1} could not load (offline?)
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={`Option ${index + 1}`}
      loading="lazy"
      onError={() => setFailed(true)}
      className="max-h-48 w-full rounded-md object-contain"
    />
  );
}

// One TOPIK listening question, used by the test page and the mistakes notebook.
export default function ListeningQuestionCard({ question, selected, revealed, onSelect, showInstruction }) {
  return (
    <Card id={`q-${question.questionNumber}`} className={`${questionCardClass} scroll-mt-32`}>
      {showInstruction ? <GroupInstruction>{question.instruction}</GroupInstruction> : null}
      <QuestionHeader number={question.questionNumber} points={question.points}>
        {question.question}
      </QuestionHeader>

      {question.context ? (
        <PassageBox>
          <p className="whitespace-pre-line">{question.context}</p>
        </PassageBox>
      ) : null}

      <div className={question.questionType === 'image_choice' ? 'mt-3.5 grid grid-cols-2 gap-2.5 sm:gap-3' : 'mt-3.5 space-y-2.5'}>
        {question.options.map((option, index) => {
          const isImage = question.questionType === 'image_choice';
          return (
            <OptionButton
              key={option}
              index={index}
              selected={selected === index}
              correct={question.answer === index}
              revealed={revealed}
              onSelect={onSelect}
              image={isImage}
            >
              {isImage ? <OptionImage src={option} index={index} /> : option}
            </OptionButton>
          );
        })}
      </div>

      {revealed ? (
        <div className="mt-4 space-y-3">
          <p className="rounded-lg bg-slate-50 p-4 text-sm font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {question.explanation}
          </p>
          {question.transcript ? (
            <details className="rounded-lg bg-slate-50 p-4 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <summary className="cursor-pointer font-bold text-slate-950 dark:text-white">Transcript</summary>
              <p className="mt-3 whitespace-pre-line leading-6">{question.transcript}</p>
            </details>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
