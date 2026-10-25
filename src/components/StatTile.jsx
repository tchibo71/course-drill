import { cn } from '@/lib/utils';

export default function StatTile({ label, value, hint, icon: Icon, tone = 'text-foreground', className }) {
  return (
    <div className={cn('rounded-2xl border border-border bg-card/70 p-3.5', className)}>
      <div className="flex items-center gap-1.5">
        {Icon ? <Icon className={cn('h-3.5 w-3.5', tone)} strokeWidth={2.2} /> : null}
        <span className="eyebrow truncate">{label}</span>
      </div>
      <p className={cn('mt-2 font-mono text-2xl font-medium tabular-nums leading-none', tone)}>{value}</p>
      {hint ? <p className="mt-1.5 text-[11px] leading-tight text-muted-foreground">{hint}</p> : null}
    </div>
  );
}