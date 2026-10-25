import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ChevronRight, Flame, Play } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/PageHeader';
import LoadingBlock from '@/components/LoadingBlock';
import MasteryBar from '@/components/MasteryBar';
import GradeBadge from '@/components/GradeBadge';
import StatTile from '@/components/StatTile';
import Tag from '@/components/Tag';
import { accent } from '@/lib/theme';
import { GRADE_BANDS, masteryPercent } from '@/lib/grade';
import { formatIntervalShort } from '@/lib/srs';
import useLibrary from '@/hooks/useLibrary';
import useMasteryBreakdown from '@/hooks/useMasteryBreakdown';

const TYPE_LABELS = {
  multiple_choice: 'Multiple choice',
  free_response: 'Short answer',
  cloze: 'Fill in the blank',
  essay: 'Explain the pattern',
  connecting: 'Connecting the dots',
};

const EMPTY_STAT = { mastery: 0, accuracy: 0, mastered: 0, tracked: 0 };

export default function Progress() {
  const { courses, perCourse, stats, loading: libraryLoading } = useLibrary();
  const { blocks, modules, byBlock, byModule, totals, loading: breakdownLoading } = useMasteryBreakdown();
  const [attempts, setAttempts] = useState([]);
  const [flagged, setFlagged] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [attemptPage, flaggedPage] = await Promise.all([
        base44.entities.Attempt.list({ sort: '-created_date', limit: 200 }),
        base44.entities.Card.filter({ verification_status: 'flagged' }, { limit: 20 }),
      ]);
      setAttempts(attemptPage?.items || []);
      setFlagged(flaggedPage?.items || []);
      setLoading(false);
    })();
  }, []);

  const byType = useMemo(() => {
    const map = {};
    attempts.forEach((a) => {
      const key = a.card_type || 'other';
      if (!map[key]) map[key] = { attempts: 0, scoreTotal: 0, correct: 0 };
      map[key].attempts += 1;
      map[key].scoreTotal += Number(a.score) || 0;
      if (a.correct) map[key].correct += 1;
    });
    return Object.entries(map).map(([type, v]) => ({
      type,
      label: TYPE_LABELS[type] || type,
      attempts: v.attempts,
      avgScore: Math.round(v.scoreTotal / v.attempts),
      accuracy: Math.round((v.correct / v.attempts) * 100),
    }));
  }, [attempts]);

  if (loading || libraryLoading || breakdownLoading) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-8 lg:px-8">
        <LoadingBlock label="Tallying mastery" />
      </div>
    );
  }

  const unseen = Math.max(0, stats.totalCards - stats.tracked);
  const sessionAccuracy = attempts.length
    ? Math.round((attempts.filter((a) => a.correct).length / attempts.length) * 100)
    : 0;
  const blocksWithCards = blocks.filter((b) => (byBlock[b.id]?.tracked || 0) > 0 || b.card_count > 0);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-28 pt-6 lg:px-8 lg:pb-16 lg:pt-10">
      <PageHeader
        eyebrow="Progress"
        title="Mastery"
        description="Mastery counts a card only after three correct answers in a row. Grades are shown for reference — any course content can be drilled freely at any time."
      />

      <section className="surface mt-7 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Across all courses</p>
            <p className="mt-2 font-mono text-4xl leading-none tabular-nums">{stats.mastery}%</p>
            <p className="mt-2 text-[11px] text-muted-foreground">
              {stats.mastered} mastered · {stats.totalCards} cards in the library
            </p>
          </div>
          <GradeBadge value={stats.mastery} size="lg" />
        </div>
        <MasteryBar value={stats.mastery} height="h-2" className="mt-5" />
        <div className="mt-3.5 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          <span>
            mastery <span className="text-foreground">{stats.mastery}%</span>
          </span>
          <span>
            accuracy <span className="text-foreground">{totals.accuracy}%</span>
          </span>
          <span>{totals.tracked} cards reviewed</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-muted-foreground">
          {GRADE_BANDS.map((band, i) => (
            <span key={band.grade}>
              <span className={`font-mono ${band.tone}`}>{band.grade}</span> {band.min}
              {i === 0 ? '–100' : `–${GRADE_BANDS[i - 1].min - 1}`}
            </span>
          ))}
        </div>
      </section>

      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatTile label="Due now" value={stats.due} tone="text-primary" />
        <StatTile label="Learning" value={stats.learning} />
        <StatTile label="Unseen" value={unseen} />
        <StatTile label="Recent accuracy" value={`${sessionAccuracy}%`} icon={Flame} />
      </div>

      <section className="mt-8">
        <h2 className="font-display text-lg font-semibold tracking-tight">By course</h2>
        <div className="mt-3.5 flex flex-col gap-2.5">
          {courses.length === 0 ? (
            <p className="text-sm text-muted-foreground">No courses loaded yet.</p>
          ) : (
            courses.map((course) => {
              const c = perCourse[course.id] || {};
              const a = accent(course.accent);
              return (
                <Link key={course.id} to={`/course/${course.id}`} className="surface block p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`h-1.5 w-1.5 rounded-full ${a.bg}`} />
                        <span className="eyebrow truncate">{course.subject || 'Course'}</span>
                      </div>
                      <h3 className="mt-1.5 font-display text-sm font-semibold tracking-tight">{course.name}</h3>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono text-sm tabular-nums">{c.mastery || 0}%</p>
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        {c.mastered || 0}/{c.cards || 0}
                      </p>
                    </div>
                  </div>
                  <MasteryBar value={c.mastery || 0} height="h-1" className="mt-3" />
                </Link>
              );
            })
          )}
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-end justify-between">
          <h2 className="font-display text-lg font-semibold tracking-tight">By block and module</h2>
          <span className="eyebrow">mastery · accuracy</span>
        </div>

        {blocksWithCards.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            No cards yet. Upload a block document to build the first deck.
          </p>
        ) : (
          <div className="mt-3.5 flex flex-col gap-2.5">
            {blocksWithCards.map((block) => {
              const bs = byBlock[block.id] || EMPTY_STAT;
              const mods = modules.filter((m) => m.block_id === block.id);
              return (
                <details key={block.id} className="surface overflow-hidden">
                  <summary className="cursor-pointer list-none p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="eyebrow truncate">{block.course_name || 'Course'}</p>
                        <p className="mt-1.5 font-display text-sm font-semibold tracking-tight">{block.title}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-mono text-sm tabular-nums">{bs.mastery}%</p>
                        <p className="mt-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
                          {bs.accuracy}% acc
                        </p>
                      </div>
                    </div>
                    <MasteryBar value={bs.mastery} height="h-1" className="mt-3" />
                  </summary>

                  <div className="border-t border-border">
                    {mods.map((module) => {
                      const ms = byModule[module.id] || EMPTY_STAT;
                      return (
                        <div
                          key={module.id}
                          className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] text-foreground/90">{module.title}</p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                                {ms.mastery}% mastery
                              </span>
                              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                                {ms.accuracy}% accuracy
                              </span>
                              {module.connecting_count > 0 ? <Tag tone="primary">cross-module</Tag> : null}
                            </div>
                          </div>
                          <div className="hidden w-20 shrink-0 sm:block">
                            <MasteryBar value={ms.mastery} height="h-1" />
                          </div>
                          <Link
                            to={`/drill?module=${module.id}`}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                          >
                            <Play className="h-2.5 w-2.5 fill-current" />
                            Drill
                          </Link>
                        </div>
                      );
                    })}
                    {mods.length === 0 ? (
                      <p className="px-4 py-3 text-[12px] text-muted-foreground">No modules parsed in this block.</p>
                    ) : null}
                  </div>
                </details>
              );
            })}
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="font-display text-lg font-semibold tracking-tight">By card type</h2>
        {byType.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No answers recorded yet. Start a drill and this fills in.</p>
        ) : (
          <div className="surface mt-3.5 overflow-hidden">
            {byType.map((row) => (
              <div key={row.type} className="flex items-center gap-4 border-b border-border px-4 py-3.5 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-foreground">{row.label}</p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {row.attempts} answers · {row.accuracy}% correct
                  </p>
                </div>
                <div className="w-28 shrink-0">
                  <MasteryBar value={row.avgScore} height="h-1" />
                  <p className="mt-1.5 text-right font-mono text-[10px] tabular-nums text-muted-foreground">
                    avg {row.avgScore}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {flagged.length > 0 ? (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight">
            <AlertTriangle className="h-4 w-4 text-rose-300" strokeWidth={2.1} />
            Flagged by self-check
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            These cards could not be supported by the document they came from, so they are held out of drilling.
          </p>
          <div className="surface mt-3.5 overflow-hidden">
            {flagged.map((card) => (
              <Link
                key={card.id}
                to={`/block/${card.block_id}`}
                className="block border-b border-border px-4 py-3.5 last:border-b-0 transition-colors hover:bg-secondary/50"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <Tag tone="flagged">Flagged</Tag>
                  <span className="eyebrow truncate">{card.module_title || card.course_name}</span>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-foreground/90">{card.prompt}</p>
                {card.verification_note ? (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-rose-300/90">{card.verification_note}</p>
                ) : null}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-8">
        <h2 className="font-display text-lg font-semibold tracking-tight">Recent answers</h2>
        {attempts.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">Nothing drilled yet.</p>
        ) : (
          <div className="surface mt-3.5 overflow-hidden">
            {attempts.slice(0, 12).map((a) => (
              <div key={a.id} className="flex items-start gap-3 border-b border-border px-4 py-3.5 last:border-b-0">
                <span
                  className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${a.correct ? 'bg-emerald-300' : 'bg-rose-300'}`}
                />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm text-foreground/90">{a.card_prompt || 'Card'}</p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {TYPE_LABELS[a.card_type] || a.card_type} · {a.grade ? `${a.grade} · ` : ''}score{' '}
                    {Math.round(a.score || 0)}
                    {a.interval_days ? ` · next ${formatIntervalShort(a.interval_days)}` : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="mt-8 text-center text-[11px] text-muted-foreground">
        Overall mastery {masteryPercent(stats.mastered, stats.totalCards)}% ·{' '}
        {stats.flagged ? `${stats.flagged} cards flagged by the self-check` : 'no flagged cards'}
      </p>
    </div>
  );
}