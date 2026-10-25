import ChoiceList from '@/components/drill/ChoiceList';
import ClozeBody from '@/components/drill/ClozeBody';
import WrittenBody from '@/components/drill/WrittenBody';
import { SupplementalTag, TypeTag, VerificationTag } from '@/components/Tag';
import { cardKind, blankAlternatives } from '@/lib/answerCheck';

export default function DrillCard({
  card,
  selected,
  onPick,
  blanks,
  onBlanks,
  text,
  onText,
  revealed,
}) {
  const kind = cardKind(card);
  const alternatives = blankAlternatives(card);

  return (
    <article className="surface overflow-hidden">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-4 py-3 sm:px-5">
        <TypeTag type={card.type} variant={card.variant} />
        {card.source_type === 'supplemental' ? (
          <SupplementalTag citation={card.source_citation} url={card.source_url} />
        ) : null}
        {card.verification_status === 'flagged' ? <VerificationTag status="flagged" note={card.verification_note} /> : null}
        <span className="ml-auto truncate font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          {card.module_title || card.course_name || ''}
        </span>
      </div>

      <div className="px-4 py-5 sm:px-5 sm:py-6">
        {kind === 'cloze' ? (
          <ClozeBody
            prompt={card.prompt}
            values={blanks}
            onChange={onBlanks}
            revealed={revealed}
            accepted={alternatives}
          />
        ) : (
          <p className="text-[17px] font-medium leading-relaxed text-foreground/95 sm:text-lg">{card.prompt}</p>
        )}

        <div className="mt-5">
          {kind === 'single' || kind === 'multi_select' ? (
            <ChoiceList
              choices={card.choices}
              multi={kind === 'multi_select'}
              selected={selected}
              onPick={onPick}
              revealed={revealed}
              correctChoices={kind === 'multi_select' ? card.correct_choices : [card.answer]}
            />
          ) : null}

          {kind === 'written' ? (
            <WrittenBody
              value={text}
              onChange={onText}
              rows={card.type === 'essay' ? 7 : 3}
              disabled={revealed}
              placeholder={
                card.type === 'essay'
                  ? 'Explain the pattern, name the mechanism, and say how it plays out in practice.'
                  : 'Answer in a sentence or two.'
              }
            />
          ) : null}

          {kind === 'free_response' ? (
            <WrittenBody
              value={text}
              onChange={onText}
              rows={5}
              disabled={revealed}
              placeholder="How do these connect? Explain the interaction."
            />
          ) : null}
        </div>

        {card.source_type === 'supplemental' && card.source_citation ? (
          <p className="mt-5 border-t border-border pt-3 text-[11px] leading-relaxed text-muted-foreground">
            Source: {' '}
            {card.source_url ? (
              <a href={card.source_url} target="_blank" rel="noreferrer" className="text-teal-300 underline-offset-2 hover:underline">
                {card.source_citation}
              </a>
            ) : (
              card.source_citation
            )}
          </p>
        ) : null}
      </div>
    </article>
  );
}