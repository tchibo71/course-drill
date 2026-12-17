import { CheckCircle2, XCircle } from 'lucide-react';
import MasteryBar from '@/components/MasteryBar';
import TwoLayerFeedback from '@/components/drill/TwoLayerFeedback';
import { cn } from '@/lib/utils';

const RUBRIC = [
  { key: 'correctness', label: 'Correctness' },
  { key: 'terminology', label: 'Terminology' },
  { key: 'reasoning', label: 'Reasoning' },
  { key: 'application', label: 'Application' },
];

export default function GradePanel({ result, card, twoLayer }) {
  if (!result) return null;
  const good = result.correct;
  const modelAnswer = result.model_answer || card?.answer || '';

  return (
    <div
      className={cn(
        'mt-4 rounded-3xl border p-4',
        good ? 'border-emerald-400/30 bg-emerald-400/[0.06]' : 'border-rose-400/30 bg-rose-400/[0.06]'
      )}
    >
      <div className="flex items-center gap-2.5">
        {good ? (
          <CheckCircle2 className="h-4 w-4 text-emerald-300" strokeWidth={2.2} />
        ) : (
          <XCircle className="h-4 w-4 text-rose-300" strokeWidth={2.2} />
        )}
        <p className={cn('text-sm font-semibold', good ? 'text-emerald-200' : 'text-rose-200')}>
          {good ? 'Correct' : 'Not yet'} · Score {result.score}
          <span className="font-mono text-xs font-normal text-muted-foreground">/100</span>
        </p>
        {result.verdict ? (
          <span className="ml-auto hidden font-mono text-[10px] uppercase tracking-wider text-muted-foreground sm:block">
            {result.verdict}
          </span>
        ) : null}
      </div>

      {result.scores ? (
        <div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3">
          {RUBRIC.map((row) => (
            <div key={row.key}>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="eyebrow">{row.label}</span>
                <span className="font-mono text-[11px] tabular-nums">{result.scores[row.key] ?? 0}</span>
              </div>
              <MasteryBar value={result.scores[row.key] ?? 0} height="h-1" />
            </div>
          ))}
        </div>
      ) : null}

      {result.feedback ? (
        <p className="mt-4 border-t border-border/70 pt-3.5 text-sm leading-relaxed text-foreground/90">
          {result.feedback}
        </p>
      ) : null}

      {result.missed_terms?.length ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="eyebrow">Missed terms</span>
          {result.missed_terms.map((term) => (
            <span
              key={term}
              className="rounded-full border border-rose-300/30 bg-rose-300/10 px-2 py-0.5 font-mono text-[10px] text-rose-300"
            >
              {term}
            </span>
          ))}
        </div>
      ) : null}

      {twoLayer ? (
        <TwoLayerFeedback
          mechanism={twoLayer.mechanism}
          labels={twoLayer.labels}
          terms={twoLayer.terms}
          weak={result.mechanism_weak}
          note={result.mechanism_note}
          onRetry={twoLayer.onRetry}
        />
      ) : null}

      {modelAnswer ? (
        <div className="mt-3.5 border-t border-border/70 pt-3.5">
          <p className="eyebrow">Model answer</p>
          <p className="mt-2 text-sm leading-relaxed text-foreground/85">{modelAnswer}</p>
        </div>
      ) : null}

      {card?.explanation && card.explanation !== modelAnswer ? (
        <div className="mt-3 border-t border-border/70 pt-3">
          <p className="eyebrow">Why</p>
          <p className="mt-2 text-sm leading-relaxed text-foreground/75">{card.explanation}</p>
        </div>
      ) : null}
    </div>
  );
}