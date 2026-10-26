import { AlertTriangle, Check, Loader2, Wand2 } from 'lucide-react';

const TONES = {
  card_is_wrong: 'border-rose-300/25 bg-rose-300/[0.07] text-rose-200/90',
  card_is_right: 'border-emerald-300/25 bg-emerald-300/[0.07] text-emerald-200/90',
  cannot_tell: 'border-amber-300/25 bg-amber-300/[0.07] text-amber-200/90',
};

const HEADLINES = {
  card_is_wrong: 'The card is wrong',
  card_is_right: 'The card holds up',
  cannot_tell: 'The source does not settle it',
};

export default function ChallengeVerdict({ verdict, card, busy, error, onApplyCorrection, onFlag, onKeep }) {
  const key = verdict?.verdict || 'cannot_tell';
  const fix = verdict?.correction;
  const Icon = key === 'card_is_right' ? Check : AlertTriangle;

  return (
    <div className="space-y-3">
      <div className={`rounded-2xl border px-3.5 py-3 ${TONES[key] || TONES.cannot_tell}`}>
        <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider">
          <Icon className="h-3.5 w-3.5" strokeWidth={2.1} />
          {HEADLINES[key] || HEADLINES.cannot_tell}
        </p>
        <p className="mt-2 text-[13px] leading-relaxed">{verdict?.ruling}</p>
      </div>

      {fix ? (
        <div className="rounded-2xl border border-border bg-secondary/40 px-3.5 py-3">
          <p className="eyebrow">Corrected card</p>
          <p className="mt-2 text-[13px] font-medium leading-relaxed">{fix.prompt || card.prompt}</p>
          {fix.correct_choices?.length ? (
            <p className="mt-1.5 text-[12px] text-emerald-300">{fix.correct_choices.join('  ·  ')}</p>
          ) : fix.accepted_answers?.length ? (
            <p className="mt-1.5 text-[12px] text-emerald-300">
              {fix.accepted_answers.map((entry) => entry.split('|')[0]).join('  ·  ')}
            </p>
          ) : fix.answer ? (
            <p className="mt-1.5 text-[12px] text-emerald-300">{fix.answer}</p>
          ) : null}
          {fix.explanation ? (
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{fix.explanation}</p>
          ) : null}
        </div>
      ) : null}

      {error ? <p className="text-xs text-rose-300">{error}</p> : null}

      <div className="flex flex-col gap-2">
        {fix ? (
          <button
            type="button"
            onClick={onApplyCorrection}
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" strokeWidth={2.1} />}
            Use the corrected card
          </button>
        ) : null}
        <button
          type="button"
          onClick={onFlag}
          disabled={busy}
          className="inline-flex items-center justify-center gap-2 rounded-2xl border border-rose-300/30 bg-rose-300/[0.07] px-5 py-3 text-sm font-semibold text-rose-200/90 transition-colors hover:bg-rose-300/[0.12] disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <AlertTriangle className="h-4 w-4" strokeWidth={2.1} />}
          Flag it and drop it from drilling
        </button>
        <button
          type="button"
          onClick={onKeep}
          disabled={busy}
          className="rounded-2xl border border-border px-5 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60"
        >
          Leave the card as it is
        </button>
      </div>
    </div>
  );
}