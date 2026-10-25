import { Link } from 'react-router-dom';
import { AlarmClock, Flame, Play, Plus, UploadCloud } from 'lucide-react';
import BlockRow from '@/components/BlockRow';
import CourseCard from '@/components/CourseCard';
import GradeBadge from '@/components/GradeBadge';
import MasteryBar from '@/components/MasteryBar';
import StatTile from '@/components/StatTile';
import EmptyState from '@/components/EmptyState';
import LoadingBlock from '@/components/LoadingBlock';
import { gradeFor } from '@/lib/grade';
import useLibrary from '@/hooks/useLibrary';

export default function Home() {
  const { courses, blocks, perCourse, stats, loading } = useLibrary({ withBlocks: true });
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  const grade = gradeFor(stats.mastery);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 lg:px-8 lg:pb-16 lg:pt-10">
      <div className="flex items-center justify-between">
        <span className="eyebrow">{today}</span>
        <span className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1">
          <Flame className="h-3.5 w-3.5 text-amber-300" strokeWidth={2.2} />
          <span className="font-mono text-[11px] tabular-nums">{stats.learning} in learning</span>
        </span>
      </div>

      <section className="relative mt-5 overflow-hidden rounded-3xl border border-border bg-card">
        <div className="grid-veil pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative grid gap-6 p-5 sm:p-7 lg:grid-cols-[1.15fr_1fr] lg:items-center">
          <div>
            <h1 className="font-display text-[28px] font-bold leading-[1.1] tracking-tight sm:text-4xl">
              Pure drilling.
              <br />
              <span className="text-primary">Nothing gated.</span>
            </h1>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Active recall on the rules, numbers and procedures from your own course documents — plus sourced
              supplemental cards where the material is thin.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <Link
                to="/drill"
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
              >
                <Play className="h-4 w-4 fill-current" />
                Start drilling
              </Link>
              <Link
                to="/upload"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-5 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <UploadCloud className="h-4 w-4" strokeWidth={2.1} />
                Add material
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <StatTile label="Due now" value={stats.due} icon={AlarmClock} tone="text-primary" />
            <StatTile label="Mastered" value={stats.mastered} />
            <StatTile label="Cards" value={stats.totalCards} />
          </div>
        </div>
      </section>

      {loading ? (
        <LoadingBlock className="mt-4" label="Loading your library" />
      ) : (
        <>
          <section className="surface mt-4 p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">Overall mastery</p>
                <p className="mt-2 font-mono text-3xl leading-none tabular-nums">{stats.mastery}%</p>
              </div>
              <GradeBadge value={stats.mastery} size="lg" />
            </div>
            <MasteryBar value={stats.mastery} height="h-2" className="mt-5" />
            <div className="mt-4 grid grid-cols-3 gap-3 text-[11px] text-muted-foreground">
              <span>
                <span className="font-mono tabular-nums text-foreground">{stats.mastered}</span> mastered
              </span>
              <span>
                <span className="font-mono tabular-nums text-foreground">{stats.learning}</span> learning
              </span>
              <span>
                <span className="font-mono tabular-nums text-foreground">{stats.fresh}</span> unseen
              </span>
            </div>
            <p className="mt-4 border-t border-border pt-3 text-[11px] text-muted-foreground">
              Grade {grade} · A 93–100 · B 85–92 · C 77–84 · D 70–76 · F below 70. Shown for reference only — nothing is
              locked.
            </p>
          </section>

          <section className="mt-8">
            <div className="flex items-end justify-between">
              <h2 className="font-display text-lg font-semibold tracking-tight">Courses</h2>
              <span className="eyebrow">{courses.length} loaded</span>
            </div>
            {courses.length === 0 ? (
              <EmptyState
                className="mt-3.5"
                icon={UploadCloud}
                title="Upload your first block document"
                description="A PDF is split into modules and every module gets all five card types generated automatically."
                action={
                  <Link
                    to="/upload"
                    className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
                  >
                    Upload a PDF
                  </Link>
                }
              />
            ) : (
              <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
                {courses.map((course) => (
                  <CourseCard
                    key={course.id}
                    course={{
                      ...course,
                      blocks: perCourse[course.id]?.blocks || 0,
                      modules: perCourse[course.id]?.modules || 0,
                      cards: perCourse[course.id]?.cards || 0,
                      due: perCourse[course.id]?.due || 0,
                      mastery: perCourse[course.id]?.mastery || 0,
                    }}
                  />
                ))}
              </div>
            )}
            <Link
              to="/upload"
              className="mt-3 flex items-center justify-center gap-2 rounded-3xl border border-dashed border-border py-4 text-sm text-muted-foreground transition-colors hover:border-muted-foreground/50 hover:text-foreground"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} />
              Upload a block PDF to build cards
            </Link>
          </section>

          <section className="mt-8">
            <div className="flex items-end justify-between">
              <h2 className="font-display text-lg font-semibold tracking-tight">Blocks</h2>
              <span className="eyebrow">{blocks.length} decks</span>
            </div>
            {blocks.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                Nothing parsed yet. Upload a block document and it lands here ready to drill.
              </p>
            ) : (
              <div className="mt-3.5 flex flex-col gap-2.5">
                {blocks.map((block) => (
                  <BlockRow key={block.id} block={block} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}