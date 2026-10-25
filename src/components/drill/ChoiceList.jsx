import { cn } from '@/lib/utils';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export default function ChoiceList({ choices = [], multi = false, selected = [], onPick, revealed, correctChoices = [] }) {
  const isCorrectChoice = (choice) =>
    correctChoices.some((c) => c.toLowerCase() === String(choice).toLowerCase());

  return (
    <div className="flex flex-col gap-2">
      {choices.map((choice, i) => {
        const picked = selected.includes(choice);
        const correct = revealed && isCorrectChoice(choice);
        const wrongPick = revealed && picked && !isCorrectChoice(choice);
        return (
          <button
            key={`${choice}-${i}`}
            type="button"
            disabled={revealed}
            onClick={() => onPick?.(choice)}
            className={cn(
              'flex w-full items-start gap-3 rounded-2xl border px-3.5 py-3 text-left text-sm transition-all',
              'border-border bg-card',
              !revealed && 'hover:border-muted-foreground/50 active:scale-[0.99]',
              picked && !revealed && 'border-primary/60 bg-primary/[0.07]',
              correct && 'border-emerald-400/60 bg-emerald-400/10',
              wrongPick && 'border-rose-400/60 bg-rose-400/10',
              revealed && !correct && !wrongPick && 'opacity-55'
            )}
          >
            <span
              className={cn(
                'mt-0.5 grid h-5 w-5 shrink-0 place-items-center border font-mono text-[10px]',
                multi ? 'rounded-md' : 'rounded-full',
                correct
                  ? 'border-emerald-400/60 bg-emerald-400/20 text-emerald-200'
                  : wrongPick
                    ? 'border-rose-400/60 bg-rose-400/20 text-rose-200'
                    : picked
                      ? 'border-primary/60 bg-primary/20 text-primary'
                      : 'border-border text-muted-foreground'
              )}
            >
              {LETTERS[i] || i + 1}
            </span>
            <span className="leading-relaxed">{choice}</span>
          </button>
        );
      })}
    </div>
  );
}