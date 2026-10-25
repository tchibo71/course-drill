import { cn } from '@/lib/utils';
import { bandFor } from '@/lib/grade';

export default function GradeBadge({ value = 0, size = 'md', className }) {
  const band = bandFor(value);
  const sizes = {
    sm: 'h-7 w-7 text-xs rounded-lg',
    md: 'h-10 w-10 text-base rounded-xl',
    lg: 'h-14 w-14 text-2xl rounded-2xl',
  };
  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center border font-display font-bold',
        sizes[size],
        band.ring,
        band.tone,
        className
      )}
      title={`Mastery ${Math.round(value)}% — grade ${band.grade}`}
    >
      {band.grade}
    </div>
  );
}