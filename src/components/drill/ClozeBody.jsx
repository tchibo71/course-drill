import { cn } from '@/lib/utils';
import { splitBlanks } from '@/lib/answerCheck';

export default function ClozeBody({ prompt, values = [], onChange, revealed, accepted = [] }) {
  const parts = splitBlanks(prompt);

  return (
    <p className="text-[17px] leading-[1.9] text-foreground/95">
      {parts.map((part, i) => (
        <span key={i}>
          {part}
          {i < parts.length - 1 ? (
            <span className="mx-0.5 inline-flex align-middle">
              <input
                value={values[i] || ''}
                onChange={(e) => {
                  const next = [...values];
                  next[i] = e.target.value;
                  onChange?.(next);
                }}
                disabled={revealed}
                placeholder="blank"
                size={Math.max(6, (accepted[i]?.[0]?.length || 8) + 2)}
                className={cn(
                  'rounded-lg border-b-2 border-x-0 border-t-0 bg-secondary/60 px-2 py-1 font-mono text-sm text-primary',
                  'placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-primary/50',
                  'border-border focus:border-primary',
                  revealed && 'border-emerald-400/60 bg-emerald-400/10 text-emerald-200'
                )}
              />
            </span>
          ) : null}
        </span>
      ))}
    </p>
  );
}