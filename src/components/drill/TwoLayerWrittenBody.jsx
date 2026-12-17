import { ArrowDown, Check } from 'lucide-react';
import WrittenBody from '@/components/drill/WrittenBody';
import { termAppears } from '@/lib/answerCheck';
import { cn } from '@/lib/utils';

export const MECHANISM_PROMPT =
  'Explain the physical process, what happens, and why it fails or succeeds — in your own words. Do not use specialized technical terms yet.';

export const LABELS_PROMPT =
  'Now map the required technical terms onto your explanation. Explicitly use every key term the question expects (e.g. soil dispersal, unsaturated soil, filtration, soil treatment, etc.). Link each term to the part of your mechanism explanation it names.';

// Two sequential layers: the process in plain language first, the terms second.
export default function TwoLayerWrittenBody({
  mechanism,
  labels,
  onMechanism,
  onLabels,
  stage = 'mechanism',
  onContinue,
  terms = [],
  disabled,
  rows = 4,
}) {
  const onLabelsLayer = stage === 'labels';

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow mb-1.5">Layer 1 · Mechanism</p>
        <p className="mb-2.5 text-[13px] leading-relaxed text-muted-foreground">{MECHANISM_PROMPT}</p>
        {onLabelsLayer ? (
          <p className="whitespace-pre-line rounded-2xl border border-border bg-secondary/40 px-4 py-3 text-[14px] leading-relaxed text-foreground/85">
            {mechanism}
          </p>
        ) : (
          <WrittenBody
            value={mechanism}
            onChange={onMechanism}
            rows={rows}
            disabled={disabled}
            placeholder="In plain language: what happens, in what order, and why it works or fails."
          />
        )}
        {!onLabelsLayer && !disabled ? (
          <button
            type="button"
            onClick={onContinue}
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Continue to terms
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {onLabelsLayer ? (
        <div>
          <p className="eyebrow mb-1.5">Layer 2 · Labels &amp; Terms</p>
          <p className="mb-2.5 text-[13px] leading-relaxed text-muted-foreground">{LABELS_PROMPT}</p>
          <WrittenBody
            value={labels}
            onChange={onLabels}
            rows={Math.max(3, rows - 1)}
            disabled={disabled}
            placeholder="Use each term, and say which part of your explanation it names."
          />
          {terms.length ? (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {terms.map((term) => {
                const hit = termAppears(labels, term);
                return (
                  <li
                    key={term}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px]',
                      hit
                        ? 'border-emerald-300/30 bg-emerald-300/10 text-emerald-200'
                        : 'border-border text-muted-foreground'
                    )}
                  >
                    {hit ? <Check className="h-3 w-3" strokeWidth={2.4} /> : null}
                    {term}
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}