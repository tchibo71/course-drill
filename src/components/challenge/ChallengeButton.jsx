import { useState } from 'react';
import { Scale } from 'lucide-react';
import ChallengeDialog from '@/components/challenge/ChallengeDialog';
import { cn } from '@/lib/utils';

export default function ChallengeButton({ card, onResolved, label = 'Challenge', className }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setOpen(true);
        }}
        className={cn(
          'inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground transition-colors hover:border-rose-300/40 hover:text-rose-300',
          className
        )}
      >
        <Scale className="h-3 w-3" />
        {label}
      </button>
      <ChallengeDialog card={card} open={open} onOpenChange={setOpen} onResolved={onResolved} />
    </>
  );
}