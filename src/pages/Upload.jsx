import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, FileText, Loader2, Sparkles, UploadCloud, Wand2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/PageHeader';
import ModuleRow from '@/components/ModuleRow';
import EmptyState from '@/components/EmptyState';
import { accentForSeed } from '@/lib/theme';
import useLibrary from '@/hooks/useLibrary';

const STEPS = { SETUP: 'setup', PARSING: 'parsing', MODULES: 'modules' };

export default function Upload() {
  const navigate = useNavigate();
  const { refresh } = useLibrary();
  const urlParams = new URLSearchParams(window.location.search);
  const presetCourse = urlParams.get('course') || '';

  const fileRef = useRef(null);
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState(presetCourse);
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseSubject, setNewCourseSubject] = useState('');
  const [blockTitle, setBlockTitle] = useState('');
  const [file, setFile] = useState(null);
  const [step, setStep] = useState(STEPS.SETUP);
  const [modules, setModules] = useState([]);
  const [blockId, setBlockId] = useState('');
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const page = await base44.entities.Course.list({ sort: 'position', limit: 60 });
      setCourses(page?.items || []);
    })();
  }, []);

  async function resolveCourse() {
    if (courseId) return courseId;
    if (!newCourseName.trim()) throw new Error('Choose a course or name a new one.');
    const created = await base44.entities.Course.create({
      name: newCourseName.trim(),
      subject: newCourseSubject.trim() || 'General',
      accent: accentForSeed(newCourseName.trim()),
      position: courses.length,
    });
    setCourses((prev) => [...prev, created]);
    setCourseId(created.id);
    return created.id;
  }

  async function parse() {
    setError('');
    if (!file) {
      setError('Choose a PDF first.');
      return;
    }
    setStep(STEPS.PARSING);
    setMessage('Uploading the document…');
    try {
      const resolvedCourseId = await resolveCourse();
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      setMessage('Reading the structure of the document…');
      const response = await base44.functions.invoke('ingestPdf', {
        course_id: resolvedCourseId,
        file_uri,
        file_name: file.name,
        block_title: blockTitle.trim(),
      });
      const data = response?.data;
      if (!data || data.error) throw new Error(data?.error || 'Parsing failed.');
      setBlockId(data.block_id);
      const modulePage = await base44.entities.Module.filter(
        { block_id: data.block_id },
        { sort: 'position', limit: 60 }
      );
      setModules(modulePage?.items || []);
      refresh();
      setMessage('');
      setStep(STEPS.MODULES);
    } catch (e) {
      setError(e?.message || 'That document could not be parsed.');
      setMessage('');
      setStep(STEPS.SETUP);
    }
  }

  async function buildCards(module) {
    setBusyId(module.id);
    setMessage(`Building cards for ${module.title}…`);
    try {
      await base44.functions.invoke('generateModuleCards', { module_id: module.id });
      const modulePage = await base44.entities.Module.filter({ block_id: blockId }, { sort: 'position', limit: 60 });
      setModules(modulePage?.items || []);
      refresh();
      setMessage('');
    } catch (e) {
      setMessage('That module could not build cards. Try it again on its own.');
    } finally {
      setBusyId('');
    }
  }

  async function buildAll() {
    const pending = modules.filter((m) => !(m.card_count > 0));
    setBusyId('all');
    for (let i = 0; i < pending.length; i += 1) {
      setMessage(`Building cards — module ${i + 1} of ${pending.length}`);
      try {
        await base44.functions.invoke('generateModuleCards', { module_id: pending[i].id });
      } catch (e) {
        setMessage(`Stopped at module ${i + 1}. Generate the rest individually.`);
        const modulePage = await base44.entities.Module.filter({ block_id: blockId }, { sort: 'position', limit: 60 });
        setModules(modulePage?.items || []);
      refresh();
        setBusyId('');
        return;
      }
    }
    const modulePage = await base44.entities.Module.filter({ block_id: blockId }, { sort: 'position', limit: 60 });
    setModules(modulePage?.items || []);
    setBusyId('');
    setMessage('');
  }

  async function supplement(module) {
    setBusyId(module.id);
    setMessage(`Finding gaps in ${module.title} and sourcing cards…`);
    try {
      const res = await base44.functions.invoke('addSupplementalCards', { module_id: module.id });
      const modulePage = await base44.entities.Module.filter({ block_id: blockId }, { sort: 'position', limit: 60 });
      setModules(modulePage?.items || []);
      refresh();
      const created = res?.data?.created ?? 0;
      setMessage(created ? `${created} cited supplemental cards added.` : res?.data?.message || '');
    } catch (e) {
      setMessage('Could not source supplemental cards for that module.');
    } finally {
      setBusyId('');
    }
  }

  async function buildConnecting() {
    setBusyId('connecting');
    setMessage('Writing connecting cards across modules…');
    try {
      const res = await base44.functions.invoke('addConnectingCards', { block_id: blockId });
      const modulePage = await base44.entities.Module.filter({ block_id: blockId }, { sort: 'position', limit: 60 });
      setModules(modulePage?.items || []);
      refresh();
      const created = res?.data?.created ?? 0;
      setMessage(created ? `${created} connecting cards added across modules.` : '');
    } catch (e) {
      setMessage('Connecting cards need at least two modules with cards built.');
    } finally {
      setBusyId('');
    }
  }

  const totalCards = modules.reduce((sum, m) => sum + (m.card_count || 0), 0);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-28 pt-6 lg:px-8 lg:pb-16 lg:pt-10">
      <PageHeader
        eyebrow="Material"
        title="Upload a block document"
        description="A block or lesson PDF is split into modules, and every module gets multiple choice, short answer, fill-in-the-blank, explain-the-pattern and connecting-the-dots cards."
      />

      {step === STEPS.SETUP ? (
        <section className="surface mt-7 p-5">
          <div className="flex flex-col gap-5">
            <div>
              <label className="eyebrow" htmlFor="course">
                Course
              </label>
              <select
                id="course"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="mt-2 w-full rounded-2xl border border-border bg-secondary/50 px-4 py-3 text-sm text-foreground focus:border-primary/60 focus:outline-none"
              >
                <option value="">— Create a new course —</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.name}
                  </option>
                ))}
              </select>
            </div>

            {!courseId ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="eyebrow" htmlFor="newName">
                    New course name
                  </label>
                  <input
                    id="newName"
                    value={newCourseName}
                    onChange={(e) => setNewCourseName(e.target.value)}
                    placeholder="e.g. Septic Systems — Tennessee"
                    className="mt-2 w-full rounded-2xl border border-border bg-secondary/50 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary/60 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="eyebrow" htmlFor="newSubject">
                    Subject area
                  </label>
                  <input
                    id="newSubject"
                    value={newCourseSubject}
                    onChange={(e) => setNewCourseSubject(e.target.value)}
                    placeholder="e.g. Wastewater"
                    className="mt-2 w-full rounded-2xl border border-border bg-secondary/50 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary/60 focus:outline-none"
                  />
                </div>
              </div>
            ) : null}

            <div>
              <label className="eyebrow" htmlFor="blockTitle">
                Block title (optional)
              </label>
              <input
                id="blockTitle"
                value={blockTitle}
                onChange={(e) => setBlockTitle(e.target.value)}
                placeholder="Left blank, the document's own title is used"
                className="mt-2 w-full rounded-2xl border border-border bg-secondary/50 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary/60 focus:outline-none"
              />
            </div>

            <div>
              <span className="eyebrow">Document</span>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="mt-2 flex w-full flex-col items-center gap-2 rounded-3xl border border-dashed border-border px-6 py-9 text-center transition-colors hover:border-primary/40"
              >
                <UploadCloud className="h-5 w-5 text-muted-foreground" strokeWidth={1.9} />
                <span className="text-sm text-foreground">{file ? file.name : 'Choose a PDF'}</span>
                <span className="text-[11px] text-muted-foreground">
                  Text-based PDF. Scanned images cannot be read. Stored privately.
                </span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </div>

            {error ? <p className="text-sm text-rose-300">{error}</p> : null}

            <button
              type="button"
              onClick={parse}
              disabled={!file}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3.5 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-50"
            >
              <Wand2 className="h-4 w-4" />
              Split into modules
            </button>
          </div>
        </section>
      ) : null}

      {step === STEPS.PARSING ? (
        <section className="surface mt-7 flex flex-col items-center gap-3 px-6 py-16 text-center">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          <p className="text-sm text-foreground">{message}</p>
          <p className="max-w-xs text-[11px] leading-relaxed text-muted-foreground">
            Long documents take a little while. Nothing is generated until the structure is confirmed.
          </p>
        </section>
      ) : null}

      {step === STEPS.MODULES ? (
        <>
          <section className="surface mt-7 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Structure found</p>
                <p className="mt-2 font-display text-base font-semibold tracking-tight">
                  {modules.length} modules · {totalCards} cards
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  to={`/drill?block=${blockId}&mode=cram`}
                  className="rounded-full border border-border px-4 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  Drill what exists
                </Link>
                <button
                  type="button"
                  onClick={buildConnecting}
                  disabled={Boolean(busyId) || modules.filter((m) => m.card_count > 0).length < 2}
                  className="rounded-full border border-lime-300/30 bg-lime-300/10 px-4 py-2.5 text-xs font-semibold text-lime-300 transition-colors hover:bg-lime-300/15 disabled:opacity-40"
                >
                  Add connecting cards
                </button>
                <button
                  type="button"
                  onClick={buildAll}
                  disabled={Boolean(busyId) || modules.every((m) => m.card_count > 0)}
                  className="rounded-full bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                >
                  Build all cards
                </button>
              </div>
            </div>
            {message ? <p className="mt-3 text-xs text-muted-foreground">{message}</p> : null}
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
              <FileText className="h-3.5 w-3.5" />
              The original document is kept so cards can be self-checked against it later.
            </p>
          </section>

          <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
            {modules.map((module) => (
              <ModuleRow
                key={module.id}
                module={module}
                stats={{ cards: module.card_count || 0, supplemental: module.supplemental_count || 0, mastery: 0 }}
                busy={busyId === module.id || busyId === 'all'}
                onGenerate={buildCards}
                onSupplemental={supplement}
              />
            ))}
          </div>

          <div className="mt-6 rounded-2xl border border-violet-300/25 bg-violet-300/[0.06] px-4 py-3.5">
            <p className="flex items-center gap-2 text-xs text-violet-200/90">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              Where a module is thin on an important concept, add supplemental cards drawn from authoritative public
              sources (TDEC, OSHA, CPSC, ANSI/OPEI, SSSA, NRCS, manufacturer manuals). Every supplemental card is tagged
              and carries its source.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate(`/block/${blockId}`)}
            className="mt-5 w-full rounded-full border border-border px-5 py-3.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Go to the block
          </button>
        </>
      ) : null}

      {step === STEPS.SETUP && courses.length === 0 ? (
        <EmptyState
          className="mt-4"
          icon={UploadCloud}
          title="First course"
          description="Name the course above and upload the first block document — that is all it takes to start drilling."
        />
      ) : null}
    </div>
  );
}