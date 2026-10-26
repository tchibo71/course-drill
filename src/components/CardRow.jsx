import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { SupplementalTag, TypeTag, VerificationTag } from '@/components/Tag';
import ChallengeButton from '@/components/challenge/ChallengeButton';

export default function CardRow({ card, onResolved }) {
  return (
    <div className="flex items-start gap-3 border-b border-border px-4 py-3.5 last:border-b-0">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <TypeTag type={card.type} variant={card.variant} />
          {card.source_type === 'supplemental' ? (
            <SupplementalTag citation={card.source_citation} url={card.source_url} />
          ) : null}
          <VerificationTag status={card.verification_status} note={card.verification_note} />
        </div>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-foreground/90">{card.prompt}</p>
        <p className="mt-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          {card.verification_status === 'verified' ? <Check className="h-3 w-3 text-emerald-300" /> : null}
          {card.module_title || card.course_name || ''}
        </p>
        {card.verification_status === 'flagged' && card.verification_note ? (
          <p className="mt-1.5 text-[11px] leading-relaxed text-rose-300/90">{card.verification_note}</p>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <Link
          to={`/drill?module=${card.module_id}`}
          className="rounded-full border border-border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
        >
          Drill
        </Link>
        <ChallengeButton card={card} onResolved={onResolved} />
      </div>
    </div>
  );
}