import { useState } from 'react';
import { Loader2, Plus, Sparkles } from 'lucide-react';
import { base44 } from '@/api/base44Client';

const PRESETS = [
  {
    id: 'definitions',
    title: 'Definitions',
    focus:
      'every definition in the document — each term together with the meaning the document gives it. Follow the subject wherever it appears, not the page order.',
    hint: 'One module of term → meaning cards, built from the whole document.',
  },
  {
    id: 'numbers',
    title: 'Numbers & sizing',
    focus:
      'every number, unit, threshold, clearance and sizing figure the document states, each with what it applies to.',
    hint: 'Every figure with its unit, drilled as numbers rather than prose.',
  },
  {
    id: 'procedures',
    title: 'Procedures',
    focus:
      'every procedure, inspection routine and ordered set of steps, kept in the document’s own order.',
    hint: 'Step order is what gets drilled here, not the concepts around it.',
  },
  {
    id: 'rules',
    title: 'Rules & permitting',
    focus:
      'every rule, requirement, permit condition, setback and separation distance the document states, named as the document names them.',
    hint: 'The regulatory conditions, kept apart from field technique.',
  },
  {
    id: 'symptoms',
    title: 'Diagnosing symptoms',
    focus:
      'every symptom-to-cause pattern the document describes, written as what you see leading to the likely cause.',
    hint: 'Symptom → cause pairs, drilled as diagnosis.',
  },
  { id: 'custom', title: '', focus: '', hint: '' },
];

const FIELD =
  'mt-2 w-full rounded-2xl border border-border bg-secondary/50 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary/60 focus:outline-none';

export default function FocusedModulePanel({ blockId, onAdded }) {
  const [presetId, setPresetId] = useState('definitions');
  const [title, setTitle] = useState('Definitions');
  const [customFocus, setCustomFocus] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const preset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
  const focus = presetId === 'custom' ? customFocus.trim() : preset.focus;

  function pickPreset(id) {
    const next = PRESETS.find((p) => p.id === id) || PRESETS[0];
    setPresetId(id);
    setTitle(next.title);
    setMessage('');
  }

  async function add() {
    if (!focus) {
      setMessage('Describe what this module should drill.');
      return;
    }
    setBusy(true);
    setMessage('Reading the stored document for that focus…');
    try {
      const response = await base44.functions.invoke('addFocusedModule', {
        block_id: blockId,
        focus,
        title: title.trim(),
      });
      const data = response?.data;
      if (!data || data.error) throw new Error(data?.error || 'That module could not be built.');
      setMessage(`“${data.module_title}” added — build its cards from the list above.`);
      onAdded?.();
    } catch (e) {
      setMessage(e?.response?.data?.error || e?.message || 'That module could not be built from this document.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="surface mt-3.5 p-4">
      <div className="flex items-start gap-2.5">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2.1} />
        <div>
          <p className="text-sm font-medium text-foreground">Add another module from this same document</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            The document is already in the library, so it can be carved into as many modules as you like — a
            definitions-only deck, a numbers deck, a procedures deck — each one drilling the same source.
          </p>
        </div>
      </div>

      <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="eyebrow" htmlFor="moduleFocus">
            Focus
          </label>
          <select id="moduleFocus" value={presetId} onChange={(e) => pickPreset(e.target.value)} className={FIELD}>
            {PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id === 'custom' ? 'Something else…' : p.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="eyebrow" htmlFor="moduleTitle">
            Module title
          </label>
          <input
            id="moduleTitle"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Definitions — A to F"
            className={FIELD}
          />
        </div>
      </div>

      {presetId === 'custom' ? (
        <div className="mt-3">
          <label className="eyebrow" htmlFor="moduleFocusText">
            What should it drill?
          </label>
          <input
            id="moduleFocusText"
            value={customFocus}
            onChange={(e) => setCustomFocus(e.target.value)}
            placeholder="e.g. every definition covering absorption and drainfield design"
            className={FIELD}
          />
        </div>
      ) : (
        <p className="mt-2.5 text-[11px] text-muted-foreground">{preset.hint}</p>
      )}

      <div className="mt-3.5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={add}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/15 disabled:opacity-50"
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
          )}
          {busy ? 'Reading the document' : 'Add module'}
        </button>
        {message ? <p className="text-[11px] text-muted-foreground">{message}</p> : null}
      </div>
    </div>
  );
}