import { useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { base44 } from '@/api/base44Client';

export default function SelfCheckPanel({ lastVerified, onDone }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  async function run() {
    setBusy(true);
    setStatus('');
    try {
      const response = await base44.functions.invoke('verifyCards', {});
      const checked = response?.data?.checked ?? 0;
      const flagged = response?.data?.flagged ?? 0;
      setStatus(
        checked
          ? `${checked} cards checked · ${flagged} flagged as unsupported.`
          : response?.data?.message || 'Nothing to check yet.'
      );
      onDone?.();
    } catch (error) {
      setStatus('The check did not finish. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const checkedOn = lastVerified ? String(lastVerified).slice(0, 10) : '';

  return (
    <div className="border-t border-border px-4 py-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          Weekly · Sundays 3am
        </span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          {checkedOn ? `Last checked ${checkedOn}` : 'Not checked yet'}
        </span>
      </div>
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="mt-3 inline-flex items-center gap-2 rounded-2xl border border-border px-5 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
      >
        <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} strokeWidth={2.1} />
        {busy ? 'Checking' : 'Run self-check now'}
      </button>
      {status ? <p className="mt-3 text-[12px] leading-relaxed text-muted-foreground">{status}</p> : null}
    </div>
  );
}