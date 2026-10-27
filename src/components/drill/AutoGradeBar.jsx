import { ArrowRight } from 'lucide-react';
import { GRADES } from '@/lib/srs';
import { cn } from '@/lib/utils';

const TONES = {
  again: 'border-rose-400/40 text-rose-200',
  hard: 'border-amber-400/40 text-amber-200',
  good: 'border-teal-400/40 text-teal-200',
  easy: 'border-lime-400/40 text-lime-200',
};

// The schedule is chosen from the answer's score, so there is nothing to rate.
export default function AutoGradeBar({ grade, interval, onNext, disabled }) {
  const meta = GRADES.find((g) => g.value === grade) || GRADES[2];
  const when = !interval || interval === 'soon' ? 'back in this session' : `back in ${interval}`;

  return (
    <div className="mt-4 flex items-center justify-between gap-3 rounded-3xl border border-border bg-card px-4 py-3">
      <div className="min-w-0">
        <p className="eyebrow">Scheduled automatically</p>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cn('rounded-full border px-2 py-0.5 text-[13px] font-semibold', TONES[meta.value])}>
            {meta.label}
          </span>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{when}</span>
        </p>
      </div>
      <button
        type="button"
        onClick={onNext}
        disabled={disabled}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60"
      >
        Next card
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
}