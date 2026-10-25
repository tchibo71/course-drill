import { cn } from '@/lib/utils';

const TYPE_LABELS = {
  multiple_choice: 'Multiple choice',
  free_response: 'Short answer',
  cloze: 'Fill in the blank',
  essay: 'Explain the pattern',
  connecting: 'Connecting the dots',
};

const TYPE_TONES = {
  multiple_choice: 'border-sky-300/25 bg-sky-300/10 text-sky-300',
  free_response: 'border-teal-300/25 bg-teal-300/10 text-teal-300',
  cloze: 'border-amber-300/25 bg-amber-300/10 text-amber-300',
  essay: 'border-violet-300/25 bg-violet-300/10 text-violet-300',
  connecting: 'border-lime-300/25 bg-lime-300/10 text-lime-300',
};

export default function Tag({ tone = 'neutral', className, children }) {
  const tones = {
    neutral: 'border-border bg-secondary text-muted-foreground',
    supplemental: 'border-violet-300/30 bg-violet-300/10 text-violet-300',
    flagged: 'border-rose-300/30 bg-rose-300/10 text-rose-300',
    verified: 'border-emerald-300/25 bg-emerald-300/10 text-emerald-300',
    source: 'border-teal-300/30 bg-teal-300/10 text-teal-300',
    primary: 'border-primary/30 bg-primary/10 text-primary',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider',
        tones[tone] || tones.neutral,
        className
      )}
    >
      {children}
    </span>
  );
}

export function TypeTag({ type, variant, className }) {
  const label =
    type === 'connecting' && variant === 'multi_select' ? 'Connecting · multi-select' : TYPE_LABELS[type] || type;
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider',
        TYPE_TONES[type] || 'border-border bg-secondary text-muted-foreground',
        className
      )}
    >
      {label}
    </span>
  );
}

export function SupplementalTag({ citation, url }) {
  const body = (
    <>
      <span className="h-1.5 w-1.5 rounded-full bg-violet-300" />
      Supplemental
    </>
  );
  if (!url) {
    return (
      <Tag tone="supplemental" title={citation || undefined}>
        {body}
      </Tag>
    );
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
      <Tag tone="supplemental">{body}</Tag>
    </a>
  );
}

export function VerificationTag({ status, note }) {
  if (status === 'flagged') {
    return (
      <Tag tone="flagged" title={note || undefined}>
        Flagged
      </Tag>
    );
  }
  if (status === 'verified') {
    return (
      <Tag tone="verified" title={note || undefined}>
        Verified
      </Tag>
    );
  }
  return null;
}