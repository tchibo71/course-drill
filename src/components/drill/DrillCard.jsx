import ChoiceList from '@/components/drill/ChoiceList';
import ClozeBody from '@/components/drill/ClozeBody';
import WrittenBody from '@/components/drill/WrittenBody';
import TwoLayerWrittenBody from '@/components/drill/TwoLayerWrittenBody';
import { SupplementalTag, TypeTag, VerificationTag } from '@/components/Tag';
import ChallengeButton from '@/components/challenge/ChallengeButton';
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
  onResolved,
  twoLayer,
}) {
  const kind = cardKind(card);
  const alternatives = blankAlternatives(card);
  const scopeLabel =
    card.scope === 'cross_module' && card.linked_module_titles?.length
      ? card.linked_module_titles.join('  ↔  ')
      : card.module_title || card.course_name || '';

  return (
    <article className="surface overflow-hidden">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-4 py-3 sm:px-5">
        <TypeTag type={card.type} variant={card.variant} />
        {card.source_type === 'supplemental' ? (
          <SupplementalTag citation={card.source_citation} url={card.source_url} />
        ) : null}
        {card.scope === 'cross_module' ? (
          <span className="inline-flex items-center rounded-full border border-lime-300/25 bg-lime-300/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-lime-300">
            Cross-module
          </span>
        ) : null}
        {card.verification_status === 'flagged' ? (
          <VerificationTag status="flagged" note={card.verification_note} />
        ) : null}
        <span className="ml-auto truncate font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          {scopeLabel}
        </span>
        <ChallengeButton card={card} onResolved={onResolved} label="Challenge" />
      </div>

      <div className="px-4 py-5 sm:px-5 sm:py-6">
        {card.concept ? (
          <p className="eyebrow mb-3">
            Concept · <span className="text-muted-foreground normal-case tracking-normal">{card.concept}</span>
          </p>
        ) : null}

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

          {kind === 'written' || kind === 'free_response' ? (
            twoLayer ? (
              <TwoLayerWrittenBody
                mechanism={twoLayer.mechanism}
                labels={twoLayer.labels}
                onMechanism={twoLayer.onMechanism}
                onLabels={twoLayer.onLabels}
                stage={twoLayer.stage}
                onContinue={twoLayer.onContinue}
                terms={card.key_terms || []}
                disabled={revealed}
                rows={card.type === 'essay' ? 6 : 4}
              />
            ) : (
              <WrittenBody
                value={text}
                onChange={onText}
                rows={kind === 'free_response' ? 5 : card.type === 'essay' ? 7 : 3}
                disabled={revealed}
                placeholder={
                  kind === 'free_response'
                    ? 'How do these connect? Explain the interaction.'
                    : card.type === 'essay'
                      ? 'Explain the pattern in your own words, name the mechanism, and say how it plays out in practice.'
                      : 'Answer in a sentence or two.'
                }
              />
            )
          ) : null}
        </div>

        {card.source_type === 'supplemental' && card.source_citation ? (
          <p className="mt-5 border-t border-border pt-3 text-[11px] leading-relaxed text-muted-foreground">
            Source:{' '}
            {card.source_url ? (
              <a
                href={card.source_url}
                target="_blank"
                rel="noreferrer"
                className="text-teal-300 underline-offset-2 hover:underline"
              >
                {card.source_citation}
              </a>
            ) : (
              card.source_citation
            )}
          </p>
        ) : null}

        {card.source_type !== 'supplemental' && card.source_text ? (
          <details className="mt-5 border-t border-border pt-3">
            <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Source text
            </summary>
            <p className="mt-2 whitespace-pre-line text-[12px] leading-relaxed text-muted-foreground">
              {card.source_text}
            </p>
          </details>
        ) : null}
      </div>
    </article>
  );
}