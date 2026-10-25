import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Play, Plus, UploadCloud } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/PageHeader';
import LoadingBlock from '@/components/LoadingBlock';
import EmptyState from '@/components/EmptyState';
import GradeBadge from '@/components/GradeBadge';
import MasteryBar from '@/components/MasteryBar';
import Tag from '@/components/Tag';
import StatTile from '@/components/StatTile';

export default function CourseDetail() {
  const { courseId } = useParams();
  const [loading, setLoading] = useState(true);
  const [course, setCourse] = useState(null);
  const [blocks, setBlocks] = useState([]);
  const [counts, setCounts] = useState({ cards: 0, mastered: 0, due: 0, supplemental: 0 });

  useEffect(() => {
    (async () => {
      const now = new Date().toISOString();
      const [c, blockPage, cards, mastered, tracked, dueTracked, supplemental] = await Promise.all([
        base44.entities.Course.get(courseId),
        base44.entities.Block.filter({ course_id: courseId }, { sort: 'position', limit: 60 }),
        base44.entities.Card.count({ course_id: courseId, active: true }),
        base44.entities.CardProgress.count({ course_id: courseId, streak: { $gte: 3 } }),
        base44.entities.CardProgress.count({ course_id: courseId }),
        base44.entities.CardProgress.count({ course_id: courseId, due_date: { $lte: now } }),
        base44.entities.Card.count({ course_id: courseId, source_type: 'supplemental' }),
      ]);
      const fresh = Math.max(0, cards - tracked);
      setCourse(c);
      setBlocks(blockPage?.items || []);
      setCounts({
        cards,
        mastered,
        due: dueTracked + fresh,
        supplemental,
        fresh,
      });
      setLoading(false);
    })();
  }, [courseId]);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-8 lg:px-8">
        <LoadingBlock label="Opening course" />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-8">
        <EmptyState title="Course not found" description="It may have been removed." />
      </div>
    );
  }

  const mastery = counts.cards ? Math.round((counts.mastered / counts.cards) * 100) : 0;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-28 pt-6 lg:px-8 lg:pb-16 lg:pt-10">
      <Link to="/" className="eyebrow transition-colors hover:text-foreground">
        ← Library
      </Link>
      <PageHeader
        className="mt-4"
        eyebrow={course.subject || 'Course'}
        title={course.name}
        description={course.description || undefined}
        actions={
          <>
            <Link
              to={`/drill?course=${course.id}`}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
            >
              <Play className="h-4 w-4 fill-current" />
              Drill course
            </Link>
            <Link
              to={`/upload?course=${course.id}`}
              className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <UploadCloud className="h-4 w-4" strokeWidth={2.1} />
              Add document
            </Link>
          </>
        }
      />

      <section className="surface mt-7 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Course mastery</p>
            <p className="mt-2 font-mono text-3xl leading-none tabular-nums">{mastery}%</p>
            <p className="mt-2 text-[11px] text-muted-foreground">
              {counts.mastered} of {counts.cards} cards at three in a row
            </p>
          </div>
          <GradeBadge value={mastery} size="lg" />
        </div>
        <MasteryBar value={mastery} height="h-2" className="mt-5" />
      </section>

      <div className="mt-3 grid grid-cols-3 gap-2.5">
        <StatTile label="Cards" value={counts.cards} />
        <StatTile label="Due" value={counts.due} tone="text-primary" />
        <StatTile label="Supplemental" value={counts.supplemental} />
      </div>

      <section className="mt-8">
        <div className="flex items-end justify-between">
          <h2 className="font-display text-lg font-semibold tracking-tight">Blocks</h2>
          <span className="eyebrow">{blocks.length} documents</span>
        </div>

        {blocks.length === 0 ? (
          <EmptyState
            className="mt-3.5"
            icon={Plus}
            title="No documents in this course yet"
            description="Upload a block or lesson PDF and it will be split into modules with cards generated for each."
            action={
              <Link
                to={`/upload?course=${course.id}`}
                className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
              >
                Upload a PDF
              </Link>
            }
          />
        ) : (
          <div className="mt-3.5 flex flex-col gap-2.5">
            {blocks.map((block) => (
              <Link
                key={block.id}
                to={`/block/${block.id}`}
                className="group surface flex items-center justify-between gap-4 p-4 transition-colors hover:border-muted-foreground/40"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="eyebrow">Block</span>
                    {block.flagged_count > 0 ? <Tag tone="flagged">{block.flagged_count} flagged</Tag> : null}
                    {block.supplemental_count > 0 ? (
                      <Tag tone="supplemental">{block.supplemental_count} supplemental</Tag>
                    ) : null}
                  </div>
                  <h3 className="mt-2 font-display text-sm font-semibold tracking-tight">{block.title}</h3>
                  <p className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {block.module_count} modules · {block.card_count} cards
                  </p>
                </div>
                <span className="font-mono text-xs text-muted-foreground transition-transform group-hover:translate-x-0.5">
                  →
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}