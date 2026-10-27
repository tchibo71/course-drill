import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, Link2, Play, RefreshCw, Wand2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/PageHeader';
import LoadingBlock from '@/components/LoadingBlock';
import EmptyState from '@/components/EmptyState';
import ModuleRow from '@/components/ModuleRow';
import FocusedModulePanel from '@/components/block/FocusedModulePanel';
import ModuleSelectionBar from '@/components/block/ModuleSelectionBar';
import CardRow from '@/components/CardRow';
import MasteryBar from '@/components/MasteryBar';
import GradeBadge from '@/components/GradeBadge';
import Tag from '@/components/Tag';
import { SRS } from '@/lib/srs';
import useLibrary from '@/hooks/useLibrary';

export default function BlockDetail() {
  const { blockId } = useParams();
  const { refresh } = useLibrary();
  const [loading, setLoading] = useState(true);
  const [block, setBlock] = useState(null);
  const [modules, setModules] = useState([]);
  const [cards, setCards] = useState([]);
  const [progress, setProgress] = useState([]);
  const [courses, setCourses] = useState([]);
  const [partnerCourse, setPartnerCourse] = useState('');
  const [busyId, setBusyId] = useState('');
  const [status, setStatus] = useState('');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [pickedModules, setPickedModules] = useState([]);
  const [includeConnecting, setIncludeConnecting] = useState(true);

  async function load(withRefresh = false) {
    const [b, modulePage, cardPage, progressPage, coursePage] = await Promise.all([
      base44.entities.Block.get(blockId),
      base44.entities.Module.filter({ block_id: blockId }, { sort: 'position', limit: 60 }),
      base44.entities.Card.filter({ block_id: blockId, active: true }, { limit: 300 }),
      base44.entities.CardProgress.filter({ block_id: blockId }, { limit: 500 }),
      base44.entities.Course.list({ sort: 'position', limit: 60 }),
    ]);
    setBlock(b);
    setModules(modulePage?.items || []);
    setCards(cardPage?.items || []);
    setProgress(progressPage?.items || []);
    setCourses(coursePage?.items || []);
    setLoading(false);
    if (withRefresh) refresh();
  }

  useEffect(() => {
    load();
  }, [blockId]);

  function toggleModule(module) {
    setPickedModules((prev) =>
      prev.includes(module.id) ? prev.filter((id) => id !== module.id) : [...prev, module.id]
    );
  }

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
      stats[m.id] = {
        cards: 0,
        supplemental: 0,
        connecting: 0,
        mastered: 0,
        tracked: 0,
        accuracyTotal: 0,
        mastery: 0,
        accuracy: 0,
        gaps: m.identified_gaps || [],
      };
    });
    cards.forEach((card) => {
      const s = stats[card.module_id];
      if (!s) return;
      s.cards += 1;
      if (card.source_type === 'supplemental') s.supplemental += 1;
      if (card.scope === 'cross_module') s.connecting += 1;
      const p = progressByCard[card.id];
      if (p) {
        s.tracked += 1;
        s.accuracyTotal += Number(p.accuracy) || 0;
        if ((p.streak || 0) >= SRS.MASTERY_STREAK) s.mastered += 1;
      }
    });
    Object.values(stats).forEach((s) => {
      s.mastery = s.cards ? Math.round((s.mastered / s.cards) * 100) : 0;
      s.accuracy = s.tracked ? Math.round(s.accuracyTotal / s.tracked) : 0;
    });
    return stats;
  }, [modules, cards, progressByCard]);

  const totals = useMemo(() => {
    const tracked = cards.filter((c) => progressByCard[c.id]);
    const mastered = tracked.filter((c) => (progressByCard[c.id].streak || 0) >= SRS.MASTERY_STREAK).length;
    const accuracyTotal = tracked.reduce((sum, c) => sum + (Number(progressByCard[c.id].accuracy) || 0), 0);
    return {
      mastered,
      tracked: tracked.length,
      accuracy: tracked.length ? Math.round(accuracyTotal / tracked.length) : 0,
      flagged: cards.filter((c) => c.verification_status === 'flagged').length,
      supplemental: cards.filter((c) => c.source_type === 'supplemental').length,
      connecting: cards.filter((c) => c.scope === 'cross_module').length,
      mastery: cards.length ? Math.round((mastered / cards.length) * 100) : 0,
    };
  }, [cards, progressByCard]);

  async function generate(module) {
    setBusyId(module.id);
    setStatus(`Building cards for ${module.title}…`);
    await base44.functions.invoke('generateModuleCards', { module_id: module.id });
    await load(true);
    setStatus('');
    setBusyId('');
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
        await load(true);
        setBusyId('');
        return;
      }
    }
    await load(true);
    setBusyId('');
    setStatus('');
  }

  async function supplemental(module) {
    setBusyId(module.id);
    setStatus(`Finding gaps in ${module.title} and sourcing cards…`);
    try {
      const res = await base44.functions.invoke('addSupplementalCards', { module_id: module.id });
      await load(true);
      const created = res?.data?.created ?? 0;
      const gaps = res?.data?.gaps?.length ?? 0;
      setStatus(
        created
          ? `${created} supplemental cards added from cited sources · ${gaps} gaps identified.`
          : res?.data?.message || 'No supplemental card could be tied to a real source, so none were added.'
      );
    } catch (e) {
      setStatus('Could not source supplemental cards for that module.');
    } finally {
      setBusyId('');
    }
  }

  async function addConnecting() {
    setBusyId('connecting');
    setStatus(partnerCourse ? 'Writing cross-course connecting cards…' : 'Writing cross-module connecting cards…');
    try {
      const res = await base44.functions.invoke('addConnectingCards', {
        block_id: blockId,
        partner_course_id: partnerCourse,
      });
      await load(true);
      const created = res?.data?.created ?? 0;
      setStatus(created ? `${created} connecting cards added across modules.` : 'No connecting card could be built.');
    } catch (e) {
      setStatus(
        e?.response?.data?.error || 'No connecting card could be tied to two real modules. Build more modules first.'
      );
    } finally {
      setBusyId('');
    }
  }

  async function verify() {
    setBusyId('verify');
    setStatus('Checking every card against the source document…');
    try {
      const res = await base44.functions.invoke('verifyCards', { block_id: blockId });
      await load(true);
      const flagged = res?.data?.flagged ?? 0;
      const checked = res?.data?.checked ?? 0;
      setStatus(
        checked ? `${checked} cards checked · ${flagged} flagged as unsupported.` : 'Nothing to check yet.'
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
  const builtModules = modules.filter((m) => moduleStats[m.id]?.cards > 0).length;
  const otherCourses = courses.filter((c) => c.id !== block.course_id);
  const picked = modules.filter((m) => pickedModules.includes(m.id));
  const drillParams = new URLSearchParams({
    block: block.id,
    modules: picked.map((m) => m.id).join(','),
  });
  if (!includeConnecting) drillParams.set('links', '0');

  return (
    <div
      className={`mx-auto w-full max-w-4xl px-4 pt-6 lg:px-8 lg:pt-10 ${
        picked.length ? 'pb-44 lg:pb-32' : 'pb-28 lg:pb-16'
      }`}
    >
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
            ) : null}
            <button
              type="button"
              onClick={verify}
              disabled={Boolean(busyId)}
              className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${busyId === 'verify' ? 'animate-spin' : ''}`} strokeWidth={2.1} />
              Self-check cards
            </button>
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
              {totals.mastered} of {cards.length} cards mastered · {totals.accuracy}% accuracy on {totals.tracked}{' '}
              reviewed
            </p>
          </div>
          <GradeBadge value={totals.mastery} size="lg" />
        </div>
        <MasteryBar value={totals.mastery} height="h-2" className="mt-5" />
        <div className="mt-3.5 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          <span>
            mastery <span className="text-foreground">{totals.mastery}%</span>
          </span>
          <span>
            accuracy <span className="text-foreground">{totals.accuracy}%</span>
          </span>
          <span>{totals.supplemental} supplemental</span>
          <span>{totals.connecting} cross-module</span>
        </div>
      </section>

      <section className="surface mt-3 p-4">
        <p className="eyebrow">Connecting the dots</p>
        <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
          Link two different modules so recall has to cross systems — or pick another course to link this block across
          subjects, such as soil properties to septic design.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <select
            value={partnerCourse}
            onChange={(e) => setPartnerCourse(e.target.value)}
            className="w-full rounded-2xl border border-border bg-secondary/50 px-4 py-3 text-sm text-foreground focus:border-primary/60 focus:outline-none sm:max-w-xs"
          >
            <option value="">Link modules inside this block</option>
            {otherCourses.map((course) => (
              <option key={course.id} value={course.id}>
                Link across to: {course.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={addConnecting}
            disabled={Boolean(busyId) || builtModules < 2}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-lime-300/30 bg-lime-300/10 px-5 py-3 text-sm font-semibold text-lime-300 transition-colors hover:bg-lime-300/15 disabled:opacity-40"
          >
            <Link2 className="h-4 w-4" strokeWidth={2.1} />
            {builtModules < 2 ? 'Needs two built modules' : 'Build connecting cards'}
          </button>
        </div>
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
              selected={pickedModules.includes(module.id)}
              onSelect={toggleModule}
            />
          ))}
        </div>
        <FocusedModulePanel blockId={blockId} onAdded={() => load(true)} />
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
                : 'Build cards for the modules above — every card type is generated together.'
            }
          />
        ) : (
          <div className="surface mt-3.5 overflow-hidden">
            {visible.map((card) => (
              <CardRow
                key={card.id}
                card={card}
                onResolved={(updated) =>
                  setCards((prev) => prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c)))
                }
              />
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

      <ModuleSelectionBar
        count={picked.length}
        includeConnecting={includeConnecting}
        onToggleConnecting={() => setIncludeConnecting((v) => !v)}
        onClear={() => setPickedModules([])}
        drillHref={`/drill?${drillParams.toString()}`}
      />
    </div>
  );
}