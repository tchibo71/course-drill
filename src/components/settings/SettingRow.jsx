import { cn } from '@/lib/utils';

// One preference: label and explanation, with its control beside or beneath it.
export default function SettingRow({ label, description, control, stacked, className }) {
  return (
    <div className={cn('px-4 py-4', stacked ? '' : 'flex items-start justify-between gap-4', className)}>
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{label}</p>
        {description ? (
          <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">{description}</p>
        ) : null}
      </div>
      <div className={cn(stacked ? 'mt-3.5' : 'shrink-0')}>{control}</div>
    </div>
  );
}