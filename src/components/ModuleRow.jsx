import { Link } from 'react-router-dom';
import { Check, Loader2, Play, Sparkles, Wand2 } from 'lucide-react';
import Tag from '@/components/Tag';
import MasteryBar from '@/components/MasteryBar';
import { cn } from '@/lib/utils';

export default function ModuleRow({ module, stats, onGenerate, onSupplemental, busy, className, selected, onSelect }) {
  const cardCount = stats?.cards ?? module.card_count ?? 0;
  const supplemental = stats?.supplemental ?? module.supplemental_count ?? 0;
  const connecting = stats?.connecting ?? module.connecting_count ?? 0;
  const mastery = stats?.mastery ?? 0;
  const accuracy = stats?.accuracy ?? 0;
  const gaps = stats?.gaps ?? module.identified_gaps ?? [];
  const ready = module.generation_status === 'ready';

  return (
    <div className={cn('surface p-4', selected && 'ring-1 ring-primary/40', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Tag tone={ready ? 'verified' : module.generation_status === 'error' ? 'flagged' : 'neutral'}>
              {module.generation_status || 'pending'}
            </Tag>
            {supplemental > 0 ? <Tag tone="supplemental">{supplemental} supplemental</Tag> : null}
            {connecting > 0 ? <Tag tone="primary">{connecting} cross-module</Tag> : null}
          </div>
          <h3 className="mt-2.5 font-display text-sm font-semibold leading-snug tracking-tight">{module.title}</h3>
          {module.summary ? (
            <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-muted-foreground">{module.summary}</p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <span className="font-mono text-xs tabular-nums text-muted-foreground">{cardCount}</span>
          {onSelect && cardCount > 0 ? (
            <button
              type="button"
              role="checkbox"
              aria-checked={Boolean(selected)}
              aria-label={`${selected ? 'Remove' : 'Add'} ${module.title} ${selected ? 'from' : 'to'} a mixed drill`}
              onClick={() => onSelect(module)}
              className={cn(
                'grid h-5 w-5 place-items-center rounded-md border transition-colors',
                selected
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border text-transparent hover:border-primary/70'
              )}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={3} />
            </button>
          ) : null}
        </div>
      </div>

      {cardCount > 0 ? (
        <div className="mt-3.5">
          <MasteryBar value={mastery} height="h-1" />
          <div className="mt-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            <span>{mastery}% mastery</span>
            <span>{accuracy}% accuracy</span>
          </div>
        </div>
      ) : null}

      {gaps.length > 0 ? (
        <div className="mt-3 rounded-2xl border border-violet-300/20 bg-violet-300/[0.05] px-3 py-2.5">
          <p className="eyebrow text-violet-300/80">Gaps flagged</p>
          <ul className="mt-1.5 space-y-1">
            {gaps.slice(0, 3).map((gap) => (
              <li key={gap} className="text-[11px] leading-relaxed text-muted-foreground">
                · {gap}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {module.generation_message ? (
        <p className="mt-3 text-[11px] leading-relaxed text-rose-300/90">{module.generation_message}</p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {cardCount > 0 ? (
          <Link
            to={`/drill?module=${module.id}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground"
          >
            <Play className="h-3 w-3 fill-current" />
            Drill
          </Link>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => onGenerate?.(module)}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Wand2 className="h-3 w-3" />}
            {busy ? 'Building' : 'Build cards'}
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => onSupplemental?.(module)}
          className="inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-violet-300/40 hover:text-violet-300 disabled:opacity-50"
        >
          <Sparkles className="h-3 w-3" strokeWidth={2.1} />
          {gaps.length ? 'Fill gaps' : 'Add supplemental'}
        </button>
      </div>
    </div>
  );
}