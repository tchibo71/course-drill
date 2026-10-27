import { Link } from 'react-router-dom';
import { Check, Play, X } from 'lucide-react';

export default function ModuleSelectionBar({ count, includeConnecting, onToggleConnecting, onClear, drillHref }) {
  if (!count) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-2.5 px-4 py-3 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <button
          type="button"
          role="checkbox"
          aria-checked={includeConnecting}
          onClick={onToggleConnecting}
          className="inline-flex items-center gap-2.5 self-start text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <span
            className={`grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border transition-colors ${
              includeConnecting
                ? 'border-violet-300/60 bg-violet-300/20 text-violet-300'
                : 'border-border text-transparent'
            }`}
          >
            <Check className="h-3 w-3" strokeWidth={3} />
          </span>
          Include connecting-the-dots cards
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClear}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border px-3.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="h-3 w-3" />
            Clear
          </button>
          <Link
            to={drillHref}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
          >
            <Play className="h-4 w-4 fill-current" />
            Drill {count} {count === 1 ? 'module' : 'modules'}
          </Link>
        </div>
      </div>
    </div>
  );
}