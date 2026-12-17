import { AlertTriangle, Check, RefreshCw, X } from 'lucide-react';
import { termAppears } from '@/lib/answerCheck';

// Shows both layers the learner wrote, the terms they actually used, and the
// non-scoring note when the mechanism layer was too thin to show a process.
export default function TwoLayerFeedback({ mechanism, labels, terms = [], weak, note, onRetry }) {
  const complete = Boolean(String(mechanism || '').trim() && String(labels || '').trim());
  const used = terms.filter((term) => termAppears(labels, term));
  const missing = terms.filter((term) => !termAppears(labels, term));

  return (
    <div className="mt-3.5 border-t border-border/70 pt-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <p className="eyebrow">Two-layer mastery</p>
        <span
          className={
            complete
              ? 'inline-flex items-center gap-1 rounded-full border border-emerald-300/30 bg-emerald-300/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-emerald-200'
              : 'inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground'
          }
        >
          {complete ? <Check className="h-3 w-3" strokeWidth={2.4} /> : <X className="h-3 w-3" strokeWidth={2.4} />}
          {complete ? 'Both layers written' : 'Not completed'}
        </span>
      </div>

      {weak ? (
        <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-300/30 bg-amber-300/[0.06] px-3.5 py-2.5">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" strokeWidth={2.1} />
          <div>
            <p className="text-[13px] font-semibold text-amber-200">Mechanism layer was thin</p>
            <p className="mt-1 text-[12px] leading-relaxed text-amber-100/80">
              {note || 'It did not explain what happens and why in plain language.'} This does not change your score.
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-3 space-y-2.5">
        <div>
          <p className="eyebrow">Layer 1 · Mechanism</p>
          <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-foreground/85">
            {mechanism || 'Nothing written.'}
          </p>
        </div>
        <div>
          <p className="eyebrow">Layer 2 · Labels &amp; Terms</p>
          <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-foreground/85">
            {labels || 'Nothing written.'}
          </p>
        </div>
      </div>

      {terms.length ? (
        <div className="mt-3">
          <p className="eyebrow">
            Terms in the label layer · <span className="normal-case tracking-normal">{used.length}/{terms.length}</span>
          </p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {used.map((term) => (
              <li
                key={term}
                className="inline-flex items-center gap-1 rounded-full border border-emerald-300/30 bg-emerald-300/10 px-2 py-0.5 font-mono text-[10px] text-emerald-200"
              >
                <Check className="h-3 w-3" strokeWidth={2.4} />
                {term}
              </li>
            ))}
            {missing.map((term) => (
              <li
                key={term}
                className="inline-flex items-center gap-1 rounded-full border border-rose-300/30 bg-rose-300/10 px-2 py-0.5 font-mono text-[10px] text-rose-300"
              >
                <X className="h-3 w-3" strokeWidth={2.4} />
                {term}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry with Two-Layer
        </button>
      ) : null}
    </div>
  );
}