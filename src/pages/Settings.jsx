import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Play, SlidersHorizontal } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/PageHeader';
import LoadingBlock from '@/components/LoadingBlock';
import { Switch } from '@/components/ui/switch';
import SettingRow from '@/components/settings/SettingRow';
import IntensityPicker from '@/components/settings/IntensityPicker';
import ExportPanel from '@/components/settings/ExportPanel';
import SelfCheckPanel from '@/components/settings/SelfCheckPanel';
import useSettings from '@/hooks/useSettings';

function SectionTitle({ icon: Icon, title }) {
  return (
    <div className="flex items-center gap-2 border-b border-border px-4 py-3.5">
      {Icon ? <Icon className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={2.1} /> : null}
      <h2 className="font-display text-sm font-semibold tracking-tight">{title}</h2>
    </div>
  );
}

export default function Settings() {
  const { settings, loading, saving, error, save } = useSettings();
  const [library, setLibrary] = useState({ courses: [], cardCount: 0, supplementalCount: 0, lastVerified: '' });
  const [libraryLoading, setLibraryLoading] = useState(true);

  const loadLibrary = useCallback(async () => {
    try {
      const [coursePage, cardCount, supplementalCount, blockPage] = await Promise.all([
        base44.entities.Course.list({ sort: 'position', limit: 60 }),
        base44.entities.Card.count({ active: true }),
        base44.entities.Card.count({ active: true, source_type: 'supplemental' }),
        base44.entities.Block.list({ sort: '-last_verified', limit: 200 }),
      ]);
      const blocks = blockPage?.items || [];
      setLibrary({
        courses: coursePage?.items || [],
        cardCount,
        supplementalCount,
        lastVerified: blocks.find((block) => block.last_verified)?.last_verified || '',
      });
    } catch (error) {
      // keep whatever was already shown rather than blocking the page
    } finally {
      setLibraryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  if (loading || libraryLoading) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-8 lg:px-8">
        <LoadingBlock label="Loading your setup" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-28 pt-6 lg:px-8 lg:pb-16 lg:pt-10">
      <PageHeader
        eyebrow="Settings"
        title="Drilling setup"
        description="How your sessions are put together. Nothing here changes the cards your documents produced."
      />

      {error ? (
        <p className="mt-5 flex items-start gap-2 rounded-2xl border border-rose-300/25 bg-rose-300/[0.06] px-4 py-3 text-xs leading-relaxed text-rose-200/90">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2.1} />
          {error}
        </p>
      ) : null}

      <section className="surface mt-6 overflow-hidden">
        <SectionTitle icon={SlidersHorizontal} title="Card sources" />
        <SettingRow
          label="Supplemental cards"
          description={`Cards written from cited outside sources to fill the gaps your uploads leave.${
            library.supplementalCount ? ` Your library has ${library.supplementalCount}.` : ''
          } Off keeps them out of drill sessions.`}
          control={
            <Switch
              checked={settings.supplemental_enabled}
              disabled={saving}
              onCheckedChange={(checked) => save({ supplemental_enabled: checked })}
            />
          }
        />
      </section>

      <section className="surface mt-3 overflow-hidden">
        <SectionTitle title="Review intensity" />
        <SettingRow
          stacked
          label="Session length"
          description="How many cards one drill session pulls in. Mastery still needs three correct answers in a row, so a shorter session changes the sitting, not the standard."
          control={
            <IntensityPicker
              value={settings.session_size}
              disabled={saving}
              onChange={(size) => save({ session_size: size })}
            />
          }
        />
      </section>

      <section className="surface mt-3 overflow-hidden">
        <SectionTitle title="Written answers" />
        <SettingRow
          label="Two-Layer Mastery Mode"
          description="Written questions open in two steps: explain the process in plain language first, then map the technical terms onto it. The official score still comes from the full answer — the mechanism layer is only checked, never scored. You can also switch it on for a single session from the drill screen."
          control={
            <Switch
              checked={settings.two_layer_enabled}
              disabled={saving}
              onCheckedChange={(checked) => save({ two_layer_enabled: checked })}
            />
          }
        />
      </section>

      <section className="surface mt-3 overflow-hidden">
        <SectionTitle title="Card self-check" />
        <p className="px-4 pt-4 text-[12px] leading-relaxed text-muted-foreground">
          Every card is re-read against the document it came from. Anything the source cannot support is flagged and
          held out of drilling until it is regenerated.
        </p>
        <SelfCheckPanel lastVerified={library.lastVerified} onDone={loadLibrary} />
      </section>

      <section className="surface mt-3 overflow-hidden">
        <SectionTitle title="Export" />
        <ExportPanel courses={library.courses} />
      </section>

      <div className="mt-6 flex flex-wrap items-center gap-2.5">
        <Link
          to="/drill"
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
        >
          <Play className="h-4 w-4 fill-current" />
          Start drilling
        </Link>
        <span className="text-[11px] text-muted-foreground">{library.cardCount} cards in your library.</span>
      </div>
    </div>
  );
}