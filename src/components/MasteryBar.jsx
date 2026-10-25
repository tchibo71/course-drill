import { cn } from '@/lib/utils';
import { bandFor } from '@/lib/grade';

export default function MasteryBar({ value = 0, className, height = 'h-1.5', showTrack = true }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const band = bandFor(pct);
  return (
    <div
      className={cn('w-full overflow-hidden rounded-full', height, showTrack && 'bg-secondary', className)}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-700 ease-out', band.tone.replace('text-', 'bg-'))}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}