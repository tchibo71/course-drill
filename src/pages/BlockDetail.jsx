import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, Play, RefreshCw, Wand2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/PageHeader';
import LoadingBlock from '@/components/LoadingBlock';
import EmptyState from '@/components/EmptyState';
import ModuleRow from '@/components/ModuleRow';
import CardRow from '@/components/CardRow';
import MasteryBar from '@/components/MasteryBar';
import GradeBadge from '@/components/GradeBadge';
import Tag from '@/components/Tag';
import { SRS } from '@/lib/srs';

export default function BlockDetail() {
  const { blockId } = useParams();
  const [loading, setLoading] = useState(true);
  const [block, setBlock] = useState(null);
  const [modules, setModules] = useState([]);
  const [cards, setCards] = useState([]);
  const [progress, setProgress] = useState([]);
  const [busyId, setBusyId] = useState('');
  const [status, setStatus] = useState('');
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  async function load() {
    const [b, modulePage, cardPage, progressPage] = await Promise.all([
      base44.entities.Block.get(blockId),
      base44.entities.Module.filter({ block_id: blockId }, { sort: 'position', limit: 60 }),
      base44.entities.Card.filter({ block_id: blockId, active: true }, { limit: 300 }),
      base44.entities.CardProgress.filter({ block_id: blockId }, { limit: 500 }),
    ]);
    setBlock(b);
    setModules(modulePage?.items || []);
    setCards(cardPage?.items || []);
    setProgress(progressPage?.items || []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [blockId]);

  const progressByCard = useMemo(() => {
    const map = {};
    progress.forEach((p) => {
      map[p.card_id] = p;
    });
    return map;
  }, [progress]);

  const moduleStats = useMemo(() => {
    const stats = {};
    modules.forEach((m) => {
      stats[m.id] = { cards: 0, supplemental: 0, mastered: 0 };
    });
    cards.forEach((c) => {
      const s = stats[c.module_id];
      if (!s) return;
      s.cards += 1;
      if (c.source_type === 'supplemental') s.supplemental += 1;
      if ((progressByCard[c.id]?.streak || 0) >= SRS.MASTERY_STREAK) s.mastered += 1;
    });
    Object.keys(stats).forEach((id) => {
      const s = stats[id];
      s.mastery = s.cards ? Math.round((s.mastered / s.cards) * 100) : 0;
    });
    return stats;
  }, [modules, cards, progressByCard]);

  const totals = useMemo(() => {
    const mastered = cards.filter((c) => (progressByCard[c.id]?.streak || 0) >= SRS.MASTERY_STREAK).length;
    const flagged = cards.filter((c) => c.verification_status === 'flagged').length;
    const supplemental = cards.filter((c) => c.source_type === 'supplemental').length;
    return {
      mastered,
      flagged,
      supplemental,
      mastery: cards.length ? Math.round((mastered / cards.length) * 100) : 0,
    };
  }, [cards, progressByCard]);

  async function generate(module) {
    setBusyId(module.id);
    setStatus(`Building cards for ${module.title}…`);
    try {
      await base44.functions.invoke('generateModuleCards', { module_id: module.id });
      await load();
      setStatus('');
    } catch (e) {
      setStatus('Card generation failed for that module. Try again.');
    } finally {
      setBusyId('');
    }
  }

  async function generateAll() {
    const pending = modules.filter((m) => !(moduleStats[m.id]?.cards > 0));
    if (!pending.length) return;
    setBusyId('all');
    for (let i = 0; i < pending.length; i += 1) {
      setStatus(`Building cards — ${i + 1} of ${pending.length}`);
      try {
        await base44.functions.invoke('generateModuleCards', { module_id: pending[i].id });
      } catch (e) {
        setStatus(`Stopped at module ${i + 1}. The rest were left untouched.`);
        await load();
        setBusyId('');
        return;
      }
    }
    await load();
    setBusyId('');
    setStatus('');
  }

  async function supplemental(module) {
    setBusyId(module.id);
    setStatus(`Sourcing supplemental cards for ${module.title}…`);
    try {
      await base44.functions.invoke('addSupplementalCards', { module_id: module.id });
      await load();
      setStatus('');
    } catch (e) {
      setStatus('Could not source supplemental cards for that module.');
    } finally {
      setBusyId('');
    }
  }

  async function verify() {
    setBusyId('verify');
    setStatus('Checking every card against the source document…');
    try {
      const res = await base44.functions.invoke('verifyCards', { block_id: blockId });
      await load();
      const flagged = res?.data?.flagged ?? 0;
      const checked = res?.data?.checked ?? 0;
      setStatus(
        checked
          ? `${checked} cards checked · ${flagged} flagged as unsupported.`
          : 'Nothing to check yet.'
      );
    } catch (e) {
      setStatus('Verification did not finish.');
    } finally {
      setBusyId('');
    }
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-8 lg:px-8">
        <LoadingBlock label="Opening block" />
      </div>
    );
  }

  if (!block) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-8">
        <EmptyState title="Block not found" description="It may have been removed." />
      </div>
    );
  }

  const visible = flaggedOnly ? cards.filter((c) => c.verification_status === 'flagged') : cards;
  const pendingCount = modules.filter((m) => !(moduleStats[m.id]?.cards > 0)).length;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-28 pt-6 lg:px-8 lg:pb-16 lg:pt-10">
      <Link to={`/course/${block.course_id}`} className="eyebrow transition-colors hover:text-foreground">
        ← {block.course_name || 'Course'}
      </Link>
      <PageHeader
        className="mt-4"
        eyebrow="Block"
        title={block.title}
        description={block.source_file_name ? `Source document: ${block.source_file_name}` : undefined}
        actions={
          <>
            <Link
              to={`/drill?block=${block.id}`}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
            >
              <Play className="h-4 w-4 fill-current" />
              Drill block
            </Link>
            {pendingCount > 0 ? (
              <button
                type="button"
                onClick={generateAll}
                disabled={Boolean(busyId)}
                className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
              >
                <Wand2 className="h-4 w-4" strokeWidth={2.1} />
                Build {pendingCount} modules
              </button>
            ) : (
              <button
                type="button"
                onClick={verify}
                disabled={Boolean(busyId)}
                className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${busyId === 'verify' ? 'animate-spin' : ''}`} strokeWidth={2.1} />
                Self-check cards
              </button>
            )}
          </>
        }
      />

      {status ? (
        <p className="mt-5 rounded-2xl border border-border bg-secondary/60 px-4 py-3 text-xs text-muted-foreground">
          {status}
        </p>
      ) : null}

      <section className="surface mt-6 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Block mastery</p>
            <p className="mt-2 font-mono text-3xl leading-none tabular-nums">{totals.mastery}%</p>
            <p className="mt-2 text-[11px] text-muted-foreground">
              {totals.mastered} of {cards.length} cards · {totals.supplemental} supplemental
            </p>
          </div>
          <GradeBadge value={totals.mastery} size="lg" />
        </div>
        <MasteryBar value={totals.mastery} height="h-2" className="mt-5" />
      </section>

      <section className="mt-8">
        <div className="flex items-end justify-between">
          <h2 className="font-display text-lg font-semibold tracking-tight">Modules</h2>
          <span className="eyebrow">{modules.length} modules</span>
        </div>
        <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
          {modules.map((module) => (
            <ModuleRow
              key={module.id}
              module={module}
              stats={moduleStats[module.id]}
              busy={busyId === module.id || busyId === 'all'}
              onGenerate={generate}
              onSupplemental={supplemental}
            />
          ))}
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-end justify-between">
          <h2 className="font-display text-lg font-semibold tracking-tight">Cards</h2>
          <div className="flex items-center gap-2">
            {totals.flagged > 0 ? (
              <button
                type="button"
                onClick={() => setFlaggedOnly((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground transition-colors hover:text-rose-300"
              >
                <AlertTriangle className="h-3 w-3" />
                {flaggedOnly ? 'Show all' : `${totals.flagged} flagged`}
              </button>
            ) : null}
            <span className="eyebrow">{visible.length} shown</span>
          </div>
        </div>

        {visible.length === 0 ? (
          <EmptyState
            className="mt-3.5"
            icon={totals.flagged > 0 ? AlertTriangle : Wand2}
            title={flaggedOnly ? 'No flagged cards' : 'No cards yet'}
            description={
              flaggedOnly
                ? 'Every card in this block is supported by the source document.'
                : 'Build cards for the modules above — all five card types are generated together.'
            }
          />
        ) : (
          <div className="surface mt-3.5 overflow-hidden">
            {visible.map((card) => (
              <CardRow key={card.id} card={card} />
            ))}
          </div>
        )}
      </section>

      {totals.flagged > 0 ? (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-rose-300/25 bg-rose-300/[0.06] px-4 py-3.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" strokeWidth={2.1} />
          <p className="text-xs leading-relaxed text-rose-200/90">
            {totals.flagged} cards could not be supported by the source document. They are kept out of drilling until
            they are regenerated. <Tag tone="flagged" className="ml-1">Flagged</Tag>
          </p>
        </div>
      ) : null}
    </div>
  );
}