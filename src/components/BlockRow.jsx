import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';
import Tag from '@/components/Tag';
import MasteryBar from '@/components/MasteryBar';

// One block on the dashboard: its mastery, and a one-tap drill into it.
export default function BlockRow({ block }) {
  const mastery = block.mastery || 0;
  const due = block.due || 0;

  return (
    <div className="surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="eyebrow truncate">{block.course_name || 'Course'}</span>
            {block.flagged_count > 0 ? <Tag tone="flagged">{block.flagged_count} flagged</Tag> : null}
            {block.supplemental_count > 0 ? (
              <Tag tone="supplemental">{block.supplemental_count} supplemental</Tag>
            ) : null}
          </div>
          <Link
            to={`/block/${block.id}`}
            className="mt-2 block font-display text-sm font-semibold leading-snug tracking-tight transition-colors hover:text-primary"
          >
            {block.title}
          </Link>
          <p className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            {block.module_count || 0} modules · {block.card_count || 0} cards
            {due > 0 ? ` · ${due} due` : ''}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-mono text-sm tabular-nums">{mastery}%</p>
          <p className="mt-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
            {block.mastered || 0}/{block.cards || 0}
          </p>
        </div>
      </div>

      <MasteryBar value={mastery} height="h-1" className="mt-3" />

      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <Link
          to={`/drill?block=${block.id}`}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
        >
          <Play className="h-3 w-3 fill-current" />
          Drill
        </Link>
        <Link
          to={`/block/${block.id}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Open block
        </Link>
      </div>
    </div>
  );
}