import { cn } from '@/lib/utils';

const LEVELS = [
  { size: 10, label: 'Light', hint: '10 per session' },
  { size: 20, label: 'Standard', hint: '20 per session' },
  { size: 40, label: 'Deep', hint: '40 per session' },
];

export default function IntensityPicker({ value, onChange, disabled }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {LEVELS.map((level) => {
        const active = Number(value) === level.size;
        return (
          <button
            key={level.size}
            type="button"
            disabled={disabled}
            onClick={() => onChange?.(level.size)}
            className={cn(
              'flex flex-col items-center gap-1 rounded-2xl border px-2 py-3 transition-colors disabled:opacity-50',
              active
                ? 'border-primary/60 bg-primary/10 text-foreground'
                : 'border-border bg-card text-muted-foreground hover:text-foreground'
            )}
          >
            <span className="text-[13px] font-semibold">{level.label}</span>
            <span className="font-mono text-[10px] tabular-nums opacity-70">{level.hint}</span>
          </button>
        );
      })}
    </div>
  );
}