import { NavLink, Outlet, Link } from 'react-router-dom';
import { Library, BarChart3, UploadCloud, Play, Settings as SettingsIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import GradeBadge from '@/components/GradeBadge';
import LibraryProvider from '@/components/LibraryProvider';
import useLibrary from '@/hooks/useLibrary';

const NAV = [
  { to: '/', label: 'Library', icon: Library, end: true },
  { to: '/progress', label: 'Progress', icon: BarChart3 },
  { to: '/upload', label: 'Material', icon: UploadCloud },
];

const SETTINGS_ITEM = { to: '/settings', label: 'Settings', icon: SettingsIcon };

function Wordmark() {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary text-primary-foreground">
        <span className="font-display text-sm font-extrabold leading-none">C</span>
      </span>
      <span className="font-mono text-[11px] font-medium uppercase tracking-[0.28em]">Course Drill</span>
    </Link>
  );
}

export default function AppShell() {
  return (
    <LibraryProvider>
      <Shell />
    </LibraryProvider>
  );
}

function Shell() {
  const { stats } = useLibrary();

  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 z-30 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-sidebar px-5 py-6 lg:flex">
        <Wordmark />
        <nav className="mt-9 flex flex-col gap-1">
          {[...NAV, SETTINGS_ITEM].map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors',
                  isActive ? 'bg-sidebar-accent text-foreground' : 'text-muted-foreground hover:text-foreground'
                )
              }
            >
              <item.icon className="h-4 w-4" strokeWidth={2.1} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-3">
          <div className="rounded-2xl border border-border bg-card p-3.5">
            <p className="eyebrow">Mastery</p>
            <div className="mt-2.5 flex items-center gap-3">
              <GradeBadge value={stats.mastery} size="md" />
              <div className="min-w-0">
                <p className="font-mono text-lg leading-none tabular-nums">{stats.mastery}%</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {stats.mastered} of {stats.totalCards} mastered
                </p>
              </div>
            </div>
          </div>
          <Link
            to="/drill"
            className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
          >
            <Play className="h-4 w-4 fill-current" />
            Start drilling
          </Link>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/85 px-4 py-3.5 backdrop-blur-xl lg:hidden">
        <Wordmark />
        <div className="flex items-center gap-2">
          <NavLink
            to="/settings"
            aria-label="Settings"
            className={({ isActive }) =>
              cn(
                'grid h-8 w-8 place-items-center rounded-full border border-border transition-colors',
                isActive ? 'text-primary' : 'text-muted-foreground'
              )
            }
          >
            <SettingsIcon className="h-4 w-4" strokeWidth={2.1} />
          </NavLink>
          <GradeBadge value={stats.mastery} size="sm" />
        </div>
      </header>

      <main className="min-w-0 flex-1">
        <Outlet />
      </main>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/90 backdrop-blur-xl lg:hidden">
        <div className="grid grid-cols-4">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium uppercase tracking-wider transition-colors',
                  isActive ? 'text-primary' : 'text-muted-foreground'
                )
              }
            >
              <item.icon className="h-5 w-5" strokeWidth={2} />
              {item.label}
            </NavLink>
          ))}
          <NavLink
            to="/drill"
            className="flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground"
          >
            <span className="grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground">
              <Play className="h-2.5 w-2.5 fill-current" />
            </span>
            Drill
          </NavLink>
        </div>
      </nav>
    </div>
  );
}