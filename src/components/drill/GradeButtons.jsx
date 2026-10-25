import { GRADES } from '@/lib/srs';
import { cn } from '@/lib/utils';

const TONES = {
  again: 'border-rose-400/40 text-rose-200 hover:bg-rose-400/10',
  hard: 'border-amber-400/40 text-amber-200 hover:bg-amber-400/10',
  good: 'border-teal-400/40 text-teal-200 hover:bg-teal-400/10',
  easy: 'border-lime-400/40 text-lime-200 hover:bg-lime-400/10',
};

export default function GradeButtons({ previews, suggested, onPick, disabled }) {
  return (
    <div className="mt-4">
      <div className="flex items-baseline justify-between">
        <span className="eyebrow">How did that go?</span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Next interval</span>
      </div>
      <div className="mt-2.5 grid grid-cols-4 gap-2">
        {GRADES.map((grade) => (
          <button
            key={grade.value}
            type="button"
            disabled={disabled}
            onClick={() => onPick?.(grade.value)}
            className={cn(
              'flex flex-col items-center gap-1 rounded-2xl border bg-card px-1.5 py-3 transition-all active:scale-[0.97] disabled:opacity-50',
              TONES[grade.value],
              suggested === grade.value && 'ring-1 ring-current'
            )}
          >
            <span className="text-[13px] font-semibold">{grade.label}</span>
            <span className="font-mono text-[10px] tabular-nums opacity-70">
              {previews?.[grade.value] ?? '—'}
            </span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
        Suggested: <span className="text-foreground">{suggested}</span>. Miss it and the count starts over — three
        correct in a row takes a card out of the rotation and onto hours-and-days spacing.
      </p>
    </div>
  );
}