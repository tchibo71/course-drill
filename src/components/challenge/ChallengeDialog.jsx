import { useState } from 'react';
import { Loader2, Scale } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import ChallengeVerdict from '@/components/challenge/ChallengeVerdict';

export default function ChallengeDialog({ card, open, onOpenChange, onResolved }) {
  const [step, setStep] = useState('ask');
  const [reason, setReason] = useState('');
  const [verdict, setVerdict] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function reset() {
    setStep('ask');
    setReason('');
    setVerdict(null);
    setError('');
    setBusy(false);
  }

  async function check() {
    setBusy(true);
    setError('');
    try {
      const response = await base44.functions.invoke('challengeCard', { card_id: card.id, reason });
      const data = response?.data;
      if (!data || data.error) {
        setError(data?.error || 'That card could not be checked.');
        return;
      }
      setVerdict(data);
      setStep('verdict');
    } catch (e) {
      setError(e?.response?.data?.error || 'That card could not be checked.');
    } finally {
      setBusy(false);
    }
  }

  async function save(patch) {
    setBusy(true);
    setError('');
    try {
      const updated = await base44.entities.Card.update(card.id, patch);
      onResolved?.(updated);
      onOpenChange(false);
      reset();
      // The block's flag tally is housekeeping: it must never make a saved card look unsaved.
      if (card.block_id) {
        base44.entities.Card.count({ block_id: card.block_id, verification_status: 'flagged' })
          .then((flagged) => base44.entities.Block.update(card.block_id, { flagged_count: flagged }))
          .catch(() => {});
      }
    } catch (e) {
      setError('That change could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  function applyCorrection() {
    const fix = verdict.correction || {};
    const patch = {
      prompt: fix.prompt || card.prompt,
      answer: fix.answer || card.answer,
      explanation: fix.explanation || card.explanation,
      verification_status: 'verified',
      verification_note: `Corrected after a challenge${verdict.note ? ` · ${verdict.note}` : ''}`,
      verified_at: new Date().toISOString(),
    };
    if (fix.correct_choices?.length) {
      if (card.variant === 'multi_select') patch.correct_choices = fix.correct_choices;
      else patch.answer = fix.correct_choices[0];
    }
    // A fill-in-the-blank card is graded on the per-blank words, so a correction has to carry them.
    if (card.type === 'cloze' && fix.accepted_answers?.length) patch.accepted_answers = fix.accepted_answers;
    save(patch);
  }

  function flagIt() {
    save({
      verification_status: 'flagged',
      verification_note:
        [verdict?.note, reason].filter(Boolean).join(' · ').slice(0, 300) || 'Flagged by the learner.',
      verified_at: new Date().toISOString(),
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-lg tracking-tight">
            <Scale className="h-4 w-4 text-rose-300" />
            Challenge this card
          </DialogTitle>
          <DialogDescription>
            {step === 'verdict'
              ? `Checked against ${verdict?.source_label || 'the source document'}.`
              : 'Say what looks wrong and the card is checked against the document it was built from.'}
          </DialogDescription>
        </DialogHeader>

        {step === 'ask' ? (
          <div className="space-y-3">
            <p className="rounded-2xl border border-border bg-secondary/50 px-3.5 py-3 text-[13px] leading-relaxed text-foreground/90">
              {card.prompt}
            </p>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="What is wrong with it? Leave blank to have the whole card checked."
            />
            {error ? <p className="text-xs text-rose-300">{error}</p> : null}
            <button
              type="button"
              onClick={check}
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {busy ? 'Checking the source' : 'Check it against the source'}
            </button>
          </div>
        ) : (
          <ChallengeVerdict
            verdict={verdict}
            card={card}
            busy={busy}
            error={error}
            onApplyCorrection={applyCorrection}
            onFlag={flagIt}
            onKeep={() => {
              onOpenChange(false);
              reset();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}