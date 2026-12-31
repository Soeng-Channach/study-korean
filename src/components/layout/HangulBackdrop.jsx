import clsx from 'clsx';

// Korean letters drifting slowly behind the log in pages. Decoration only: pure
// CSS transforms, so it costs little battery and works offline. Letters stand
// still for people who have reduced motion turned on.
// Most sit near the edges to keep the form's text easy to read; `wide` ones are
// left out on phones.
const LETTERS = [
  { char: '한', top: '8%', left: '6%', size: '6.5rem', seconds: 22 },
  { char: '글', top: '64%', left: '4%', size: '8rem', seconds: 28, reverse: true },
  { char: 'ㅎ', top: '38%', left: '14%', size: '3.5rem', seconds: 18, wide: true },
  { char: '가', top: '84%', left: '20%', size: '4.5rem', seconds: 24, wide: true },
  { char: 'ㅏ', top: '20%', left: '22%', size: '3rem', seconds: 20, reverse: true, wide: true },
  { char: 'ㄱ', top: '10%', left: '33%', size: '3.5rem', seconds: 26, wide: true },
  { char: '말', top: '92%', left: '67%', size: '4rem', seconds: 21, reverse: true },
  { char: '꿈', top: '6%', left: '76%', size: '5rem', seconds: 25, reverse: true },
  { char: 'ㅁ', top: '30%', left: '72%', size: '3rem', seconds: 19, wide: true },
  { char: '국', top: '36%', left: '86%', size: '7rem', seconds: 27 },
  { char: 'ㅂ', top: '62%', left: '75%', size: '3.5rem', seconds: 23, reverse: true, wide: true },
  { char: '어', top: '74%', left: '84%', size: '6rem', seconds: 20 }
];

export default function HangulBackdrop() {
  return (
    <div
      aria-hidden="true"
      lang="ko"
      className="pointer-events-none absolute inset-0 select-none overflow-hidden bg-gradient-to-br from-brand-50 via-paper to-brand-100/70 dark:from-slate-950 dark:via-slate-950 dark:to-brand-900/50"
    >
      {LETTERS.map(({ char, top, left, size, seconds, reverse, wide }) => (
        <span
          key={char}
          className={clsx(
            'absolute animate-drift font-black leading-none text-brand-500/[0.13] motion-reduce:animate-none dark:text-brand-300/[0.12]',
            wide && 'hidden md:block'
          )}
          style={{
            top,
            left,
            fontSize: size,
            animationDuration: `${seconds}s`,
            animationDirection: reverse ? 'reverse' : 'normal',
            // Start part-way through, so the letters never move in step.
            animationDelay: `-${seconds * 0.37}s`
          }}
        >
          {char}
        </span>
      ))}
    </div>
  );
}
