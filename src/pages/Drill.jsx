import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Loader2, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import DrillCard from '@/components/drill/DrillCard';
import DrillSummary from '@/components/drill/DrillSummary';
import GradePanel from '@/components/drill/GradePanel';
import AutoGradeBar from '@/components/drill/AutoGradeBar';
import EmptyState from '@/components/EmptyState';
import LoadingBlock from '@/components/LoadingBlock';
import useDrillKeys from '@/hooks/useDrillKeys';
import { Switch } from '@/components/ui/switch';
import { loadSettings } from '@/hooks/useSettings';
import { applyReview, isDue, previewLabels, suggestGrade, SRS } from '@/lib/srs';
import { blankCount, cardKind, gradeObjective, isWrittenCard } from '@/lib/answerCheck';

const FALLBACK_SESSION = 20;

export default function Drill() {
  const urlParams = new URLSearchParams(window.location.search);
  const courseId = urlParams.get('course') || '';
  const blockId = urlParams.get('block') || '';
  const moduleId = urlParams.get('module') || '';
  const modulesParam = urlParams.get('modules') || '';
  const includeLinks = urlParams.get('links') !== '0';
  const moduleIds = useMemo(
    () =>
      modulesParam
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    [modulesParam]
  );
  const mode = urlParams.get('mode') === 'cram' ? 'cram' : 'due';

  const [loading, setLoading] = useState(true);
  const [queue, setQueue] = useState([]);
  const [progressMap, setProgressMap] = useState({});
  const [scopeLabel, setScopeLabel] = useState('All courses');
  const [supplementalOff, setSupplementalOff] = useState(false);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState('answering');
  const [selected, setSelected] = useState([]);
  const [blanks, setBlanks] = useState([]);
  const [text, setText] = useState('');
  const [mechanism, setMechanism] = useState('');
  const [labels, setLabels] = useState('');
  const [layerStage, setLayerStage] = useState('mechanism');
  const [twoLayer, setTwoLayer] = useState(false);
  const [outcome, setOutcome] = useState(null);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({ reviewed: 0, correct: 0, reinforced: 0, done: 0 });
  const [sessionTotal, setSessionTotal] = useState(0);

  const backTo = blockId ? `/block/${blockId}` : courseId ? `/course/${courseId}` : '/';

  useEffect(() => {
    (async () => {
      const scope = {};
      if (moduleIds.length) scope.module_id = { $in: moduleIds };
      else if (moduleId) scope.module_id = moduleId;
      else if (blockId) scope.block_id = blockId;
      else if (courseId) scope.course_id = courseId;

      const [cardPage, progPage, named, prefs] = await Promise.all([
        base44.entities.Card.filter({ ...scope, active: true }, { limit: 300 }),
        base44.entities.CardProgress.filter(scope, { limit: 500 }),
        moduleIds.length
          ? base44.entities.Module.filter({ id: { $in: moduleIds } }, { limit: 60 }).catch(() => null)
          : moduleId
            ? base44.entities.Module.get(moduleId).catch(() => null)
            : blockId
              ? base44.entities.Block.get(blockId).catch(() => null)
              : courseId
                ? base44.entities.Course.get(courseId).catch(() => null)
                : Promise.resolve(null),
        loadSettings(),
      ]);

      const map = {};
      (progPage?.items || []).forEach((p) => {
        map[p.card_id] = p;
      });

      const allowSupplemental = prefs?.settings?.supplemental_enabled !== false;
      const sessionSize = prefs?.settings?.session_size || FALLBACK_SESSION;

      const allCards = (cardPage?.items || []).filter((c) => c.verification_status !== 'flagged');
      const allowed = allowSupplemental ? allCards : allCards.filter((c) => c.source_type !== 'supplemental');
      const scoped = includeLinks ? allowed : allowed.filter((c) => c.scope !== 'cross_module');

      const fresh = [];
      const dueNow = [];
      const later = [];
      scoped.forEach((c) => {
        const p = map[c.id];
        if (!p) fresh.push(c);
        else if (mode === 'cram' || isDue(p)) dueNow.push(c);
        else later.push(c);
      });

      const ordered = mode === 'cram' ? [...dueNow, ...fresh, ...later] : [...dueNow, ...fresh];
      // Fisher–Yates shuffle so a multi-module session never drills in module order,
      // and the same scope lands differently every time.
      for (let i = ordered.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
      }

      const session = ordered.slice(0, sessionSize);
      setProgressMap(map);
      setQueue(session);
      setSessionTotal(session.length);
      setScopeLabel(
        moduleIds.length
          ? moduleIds.length === 1
            ? named?.items?.[0]?.title || 'Module'
            : `${moduleIds.length} modules`
          : named?.title || named?.name || 'All courses'
      );
      setSupplementalOff(!allowSupplemental && allCards.length > scoped.length);
      setTwoLayer(prefs?.settings?.two_layer_enabled === true);
      setLoading(false);
    })();
  }, [courseId, blockId, moduleId, modulesParam, includeLinks, mode]);

  const card = queue[index];
  const kind = card ? cardKind(card) : 'written';

  useEffect(() => {
    setSelected([]);
    setBlanks(card ? new Array(blankCount(card.prompt)).fill('') : []);
    setText('');
    setMechanism('');
    setLabels('');
    setLayerStage('mechanism');
    setOutcome(null);
    setError('');
    setPhase('answering');
  }, [index, card]);

  const isWritten = card ? isWrittenCard(card) : false;
  const twoLayerActive = twoLayer && isWritten;
  const showingMechanism = twoLayerActive && layerStage === 'mechanism';

  const previews = useMemo(() => previewLabels(card ? progressMap[card.id] : null), [card, progressMap]);
  // No rating to tap: the schedule follows the score the answer earned.
  const autoGrade = outcome ? suggestGrade(outcome) : 'good';

  // Session override: switching the mode starts the current question over cleanly.
  const setTwoLayerMode = useCallback((on) => {
    setTwoLayer(on);
    setText('');
    setMechanism('');
    setLabels('');
    setLayerStage('mechanism');
    setOutcome(null);
    setError('');
    setPhase('answering');
  }, []);

  const continueToTerms = useCallback(() => {
    if (!mechanism.trim()) {
      setError('Write the mechanism first, even roughly — the terms come second.');
      return;
    }
    setError('');
    setLayerStage('labels');
  }, [mechanism]);

  const retryTwoLayer = useCallback(() => {
    setText('');
    setMechanism('');
    setLabels('');
    setLayerStage('mechanism');
    setTwoLayer(true);
    setOutcome(null);
    setError('');
    setPhase('answering');
  }, []);

  const submit = useCallback(
    async (override = {}) => {
      if (!card || phase !== 'answering') return;
      const picked = override.selected ?? selected;
      const filled = override.blanks ?? blanks;
      const written = override.text ?? text;

      if (twoLayerActive) {
        if (layerStage === 'mechanism') {
          continueToTerms();
          return;
        }
        if (!mechanism.trim() || !labels.trim()) {
          setError('Fill in both layers before submitting.');
          return;
        }
      }

      let payload = '';
      if (kind === 'cloze') payload = filled.join(' ');
      else if (kind === 'single' || kind === 'multi_select') payload = picked.join(' | ');
      else if (twoLayerActive) {
        payload = `MECHANISM (plain language):\n${mechanism.trim()}\n\nLABELS & TERMS:\n${labels.trim()}`;
      } else payload = written.trim();

      if (!payload) {
        setError('Enter an answer first.');
        return;
      }

      setError('');
      setPhase('grading');

      let result;
      if (isWrittenCard(card)) {
        const response = await base44.functions.invoke('gradeResponse', {
          card_id: card.id,
          user_answer: payload,
          ...(twoLayerActive
            ? { two_layer: true, mechanism: mechanism.trim(), labels: labels.trim() }
            : {}),
        });
        result = response?.data;
        if (!result || result.error) {
          setError(result?.error || 'The evaluator could not score that answer. Try again.');
          setPhase('answering');
          return;
        }
      } else {
        result = gradeObjective(card, { selected: picked, blanks: filled });
      }

      result = { ...result, _answer: payload, _twoLayer: twoLayerActive };
      setOutcome(result);
      setPhase('reviewed');
    },
    [card, phase, selected, blanks, text, kind, twoLayerActive, layerStage, mechanism, labels, continueToTerms]
  );

  const chooseGrade = useCallback(
    async (grade) => {
      if (!card || phase !== 'reviewed') return;
      setPhase('saving');

      const before = progressMap[card.id];
      const incoming = applyReview(before, grade);
      const crossed =
        (before?.streak || 0) < SRS.MASTERY_STREAK && incoming.streak >= SRS.MASTERY_STREAK;
      // Short of three in a row it stays in this session's rotation, landing at an
      // unpredictable spot so the next appearance cannot be anticipated.
      const loopsBack = incoming.streak < SRS.MASTERY_STREAK;

      const saved = before
        ? await base44.entities.CardProgress.update(before.id, incoming)
        : await base44.entities.CardProgress.create({
            card_id: card.id,
            course_id: card.course_id,
            block_id: card.block_id,
            module_id: card.module_id,
            ...incoming,
          });
      setProgressMap((prev) => ({ ...prev, [card.id]: saved }));

      const correct = grade !== 'again';
      await base44.entities.Attempt.create({
        card_id: card.id,
        course_id: card.course_id,
        block_id: card.block_id,
        module_id: card.module_id,
        card_type: card.type,
        card_prompt: String(card.prompt || '').slice(0, 400),
        user_answer: String(outcome?._answer || '').slice(0, 2000),
        grade,
        interval_days: incoming.interval_days,
        correct,
        score: Number(outcome?.score) || 0,
        scores: outcome?.scores || undefined,
        feedback: outcome?.feedback || '',
        ...(outcome?._twoLayer
          ? {
              two_layer: true,
              mechanism_answer: String(mechanism || '').slice(0, 2000),
              labels_answer: String(labels || '').slice(0, 2000),
              mechanism_weak: Boolean(outcome?.mechanism_weak),
              mechanism_note: String(outcome?.mechanism_note || '').slice(0, 300),
            }
          : {}),
      });

      setStats((prev) => ({
        reviewed: prev.reviewed + 1,
        correct: prev.correct + (correct ? 1 : 0),
        reinforced: prev.reinforced + (crossed ? 1 : 0),
        done: prev.done + (loopsBack ? 0 : 1),
      }));

      if (loopsBack) {
        setQueue((prev) => {
          const next = [...prev];
          const room = next.length - index - 1;
          const gap = Math.min(room, 3 + Math.floor(Math.random() * 8));
          next.splice(index + 1 + gap, 0, card);
          return next;
        });
      } else if (index + 1 >= queue.length) {
        base44.analytics.track({
          eventName: 'drill_session_complete',
          properties: {
            mode,
            scope: modulesParam
              ? 'modules'
              : moduleId
                ? 'module'
                : blockId
                  ? 'block'
                  : courseId
                    ? 'course'
                    : 'all',
          },
        });
      }
      setIndex((i) => i + 1);
    },
    [card, phase, progressMap, outcome, index, queue.length, mode, moduleId, modulesParam, blockId, courseId, mechanism, labels]
  );

  const advance = useCallback(() => chooseGrade(autoGrade), [chooseGrade, autoGrade]);

  const handleResolved = useCallback((updated) => {
    if (!updated?.id) return;
    // A card the learner has flagged out does not belong in this session's rotation.
    if (updated.verification_status === 'flagged') {
      setQueue((prev) => prev.filter((c) => c.id !== updated.id));
      setSessionTotal((t) => Math.max(1, t - 1));
    } else {
      setQueue((prev) => prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c)));
    }
  }, []);

  const pickChoice = useCallback(
    (choice) => {
      if (!card) return;
      if (kind === 'multi_select') {
        setSelected((prev) => (prev.includes(choice) ? prev.filter((c) => c !== choice) : [...prev, choice]));
      } else {
        setSelected([choice]);
        submit({ selected: [choice] });
      }
    },
    [card, kind, submit]
  );

  useDrillKeys({
    phase,
    choiceCount: card?.choices?.length || 0,
    onNext: advance,
    onPick: (choiceIndex) => {
      const choice = card?.choices?.[choiceIndex];
      if (choice) pickChoice(choice);
    },
    onSubmit: () => submit(),
  });

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-10">
        <LoadingBlock label="Assembling your drill" />
      </div>
    );
  }

  if (!queue.length) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-10">
        <EmptyState
          icon={ArrowRight}
          title={mode === 'cram' ? 'No cards in this scope' : 'Nothing due right now'}
          description={`${
            mode === 'cram'
              ? 'Build cards from a course document and they will show up here.'
              : 'Every card in this scope is scheduled for later. Switch to cram to drill anyway — nothing is ever locked.'
          }${supplementalOff ? ' Supplemental cards are switched off in settings.' : ''}`}
          action={
            <div className="flex flex-wrap justify-center gap-2.5">
              <Link
                to={`/drill?${new URLSearchParams({
                  ...(moduleIds.length && { modules: moduleIds.join(',') }),
                  ...(moduleId && { module: moduleId }),
                  ...(blockId && { block: blockId }),
                  ...(!includeLinks && { links: '0' }),
                  ...(courseId && { course: courseId }),
                  mode: 'cram',
                }).toString()}`}
                className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
              >
                Cram everything
              </Link>
              <Link to={backTo} className="rounded-full border border-border px-5 py-3 text-sm text-muted-foreground">
                Back
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  if (!card) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-10">
        <DrillSummary stats={stats} scopeLabel={scopeLabel} backTo={backTo} />
      </div>
    );
  }

  const total = sessionTotal || queue.length;
  const done = Math.min(stats.done, total);
  const pct = total ? Math.round((done / total) * 100) : 0;
  const revealed = phase === 'reviewed' || phase === 'saving';
  const choiceCount = card.choices?.length || 0;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 py-3">
          <Link
            to={backTo}
            className="grid h-8 w-8 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:text-foreground"
            aria-label="Exit drill"
          >
            <X className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="eyebrow truncate">{mode === 'cram' ? 'Cram' : 'Due today'}</p>
            <p className="truncate text-xs text-muted-foreground">{scopeLabel}</p>
          </div>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {done}/{total}
          </span>
        </div>
        <div className="h-0.5 w-full bg-secondary">
          <div className="h-full bg-primary transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        {isWritten && phase === 'answering' ? (
          <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-4 py-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Two-layer mastery
            </span>
            <Switch checked={twoLayer} onCheckedChange={setTwoLayerMode} aria-label="Two-layer mastery mode" />
          </div>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-32 pt-5 sm:pb-12">
        <DrillCard
          card={card}
          selected={selected}
          onPick={pickChoice}
          blanks={blanks}
          onBlanks={setBlanks}
          text={text}
          onText={setText}
          revealed={revealed}
          onResolved={handleResolved}
          twoLayer={
            twoLayerActive
              ? {
                  mechanism,
                  labels,
                  stage: layerStage,
                  onMechanism: setMechanism,
                  onLabels: setLabels,
                  onContinue: continueToTerms,
                }
              : null
          }
        />

        {error ? <p className="mt-3 text-sm text-rose-300">{error}</p> : null}

        {phase === 'reviewed' ? (
          <GradePanel
            result={outcome}
            card={card}
            twoLayer={
              outcome?._twoLayer
                ? { mechanism, labels, terms: card.key_terms || [], onRetry: retryTwoLayer }
                : null
            }
          />
        ) : null}

        {phase === 'reviewed' ? (
          <AutoGradeBar
            grade={autoGrade}
            interval={previews?.[autoGrade]}
            onNext={advance}
            disabled={phase !== 'reviewed'}
          />
        ) : null}

        {phase === 'reviewed' ? (
          <p className="mt-2 hidden font-mono text-[10px] uppercase tracking-wider text-muted-foreground sm:block">
            Press Enter for the next card
          </p>
        ) : null}

        {phase === 'answering' || phase === 'grading' ? (
          <div className="mt-5 flex items-center justify-between gap-3">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              {twoLayerActive
                ? showingMechanism
                  ? 'Layer 1 of 2 · mechanism'
                  : 'Layer 2 of 2 · terms'
                : kind === 'single'
                  ? 'Tap an answer'
                  : 'Answer, then submit'}
              {choiceCount && kind !== 'written' ? (
                <span className="hidden sm:inline"> · or press 1–{choiceCount}</span>
              ) : null}
            </span>
            {kind === 'single' ? null : (
              <button
                type="button"
                onClick={() => submit()}
                disabled={phase === 'grading'}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60"
              >
                {phase === 'grading' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {phase === 'grading' ? 'Scoring' : showingMechanism ? 'Continue' : 'Submit answer'}
              </button>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}