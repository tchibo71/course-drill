import { Link } from 'react-router-dom';
import { Play, RotateCcw } from 'lucide-react';
import StatTile from '@/components/StatTile';
import { gradeFor } from '@/lib/grade';
import GradeBadge from '@/components/GradeBadge';

export default function DrillSummary({ stats, scopeLabel, backTo }) {
  const accuracy = stats.reviewed ? Math.round((stats.correct / stats.reviewed) * 100) : 0;
  const grade = gradeFor(accuracy);

  return (
    <div className="surface p-6 sm:p-8">
      <p className="eyebrow">Session complete</p>
      <div className="mt-3 flex items-start justify-between gap-4">
        <h2 className="font-display text-2xl font-bold leading-tight tracking-tight">
          {stats.reviewed} {stats.reviewed === 1 ? 'card' : 'cards'} drilled
        </h2>
        <GradeBadge value={accuracy} size="lg" />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {scopeLabel} · grade {grade} on this session. Mastery still counts only cards you have three in a row correct.
      </p>

      <div className="mt-6 grid grid-cols-3 gap-2.5">
        <StatTile label="Correct" value={stats.correct} />
        <StatTile label="Missed" value={stats.reviewed - stats.correct} />
        <StatTile label="Accuracy" value={`${accuracy}%`} tone="text-primary" />
      </div>

      {stats.reinforced ? (
        <p className="mt-4 rounded-2xl border border-border bg-secondary/50 px-4 py-3 text-sm text-muted-foreground">
          <span className="font-mono tabular-nums text-primary">{stats.reinforced}</span> cards earned three correct in
          a row and left the rotation — they come back in hours and days now, not every session.
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-2.5">
        <Link
          to="/drill"
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
        >
          <Play className="h-4 w-4 fill-current" />
          Drill more
        </Link>
        <Link
          to={backTo}
          className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <RotateCcw className="h-4 w-4" strokeWidth={2.1} />
          Back to library
        </Link>
      </div>
    </div>
  );
}