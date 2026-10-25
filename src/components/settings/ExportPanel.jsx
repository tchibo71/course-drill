import { useState } from 'react';
import { Download, FileJson, Loader2 } from 'lucide-react';
import { exportDeck, exportProgress } from '@/lib/exportData';

export default function ExportPanel({ courses }) {
  const [scope, setScope] = useState('');
  const [busy, setBusy] = useState('');
  const [status, setStatus] = useState('');

  async function run(kind) {
    setBusy(kind);
    setStatus('');
    try {
      if (kind === 'progress') {
        const count = await exportProgress();
        setStatus(
          count
            ? `${count} reviewed cards written to your progress file.`
            : 'Nothing reviewed yet — drill a few cards and this fills in.'
        );
      } else {
        const course = courses.find((c) => c.id === scope);
        const count = await exportDeck({ courseId: scope, label: course?.name || 'all courses' });
        setStatus(count ? `${count} cards written to the deck file.` : 'No cards in that scope yet.');
      }
    } catch (error) {
      setStatus('That export did not finish. Try again.');
    } finally {
      setBusy('');
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center">
        <select
          value={scope}
          onChange={(event) => setScope(event.target.value)}
          className="w-full rounded-2xl border border-border bg-secondary/50 px-4 py-3 text-sm text-foreground focus:border-primary/60 focus:outline-none sm:max-w-xs"
        >
          <option value="">Every course</option>
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => run('deck')}
          disabled={Boolean(busy)}
          className="inline-flex items-center justify-center gap-2 rounded-2xl border border-border px-5 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
        >
          {busy === 'deck' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FileJson className="h-4 w-4" strokeWidth={2.1} />
          )}
          Export deck
        </button>
      </div>

      <div className="flex flex-col gap-2 border-t border-border px-4 py-4 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => run('progress')}
          disabled={Boolean(busy)}
          className="inline-flex items-center justify-center gap-2 rounded-2xl border border-border px-5 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
        >
          {busy === 'progress' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" strokeWidth={2.1} />
          )}
          Export progress
        </button>
        <p className="text-[11px] leading-relaxed text-muted-foreground sm:flex-1">
          Progress exports as a spreadsheet: every reviewed card with its streak, accuracy and next due date.
        </p>
      </div>

      {status ? (
        <p className="border-t border-border px-4 py-3 text-[12px] leading-relaxed text-muted-foreground">{status}</p>
      ) : null}
    </div>
  );
}