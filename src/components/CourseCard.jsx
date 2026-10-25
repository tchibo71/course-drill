import { Link } from 'react-router-dom';
import { ChevronRight, Layers } from 'lucide-react';
import MasteryBar from '@/components/MasteryBar';
import { accent } from '@/lib/theme';

export default function CourseCard({ course }) {
  const a = accent(course.accent);
  return (
    <Link
      to={`/course/${course.id}`}
      className="group relative flex flex-col justify-between gap-4 overflow-hidden rounded-3xl border border-border bg-card p-4 transition-colors hover:border-muted-foreground/40 active:scale-[0.995] sm:p-5"
    >
      <div
        className={`pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full ${a.soft} blur-2xl transition-opacity group-hover:opacity-80`}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${a.bg}`} />
            <span className="eyebrow truncate">{course.subject || 'Course'}</span>
          </div>
          <h3 className="mt-2 font-display text-base font-semibold leading-snug tracking-tight">
            {course.name}
          </h3>
          <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Layers className="h-3 w-3" strokeWidth={2.2} />
            {course.blocks} blocks · {course.modules} modules · {course.cards} cards
          </p>
        </div>
        <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </div>

      <div className="relative">
        <div className="mb-2 flex items-baseline justify-between">
          <span className="eyebrow">Mastery</span>
          <span className="font-mono text-sm tabular-nums">{course.mastery}%</span>
        </div>
        <MasteryBar value={course.mastery} />
        <p className="mt-2.5 text-[11px] text-muted-foreground">
          <span className="font-mono tabular-nums text-foreground">{course.due}</span> cards due
        </p>
      </div>
    </Link>
  );
}