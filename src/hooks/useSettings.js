import { useCallback, useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

export const SESSION_SIZES = [10, 20, 40];

export const DEFAULT_SETTINGS = { supplemental_enabled: true, session_size: 20, two_layer_enabled: false };

const asItems = (result) => (Array.isArray(result) ? result : result?.items || []);

const normalize = (record) => ({
  supplemental_enabled: record?.supplemental_enabled !== false,
  session_size: SESSION_SIZES.includes(Number(record?.session_size))
    ? Number(record.session_size)
    : DEFAULT_SETTINGS.session_size,
  two_layer_enabled: record?.two_layer_enabled === true,
});

// Reads the signed-in user's drilling preferences, falling back to defaults.
export async function loadSettings() {
  try {
    const me = await base44.auth.me();
    if (!me?.id) return { settings: { ...DEFAULT_SETTINGS }, recordId: '' };
    const page = await base44.entities.UserSettings.filter({ created_by_id: me.id }, { limit: 1 });
    const record = asItems(page)[0];
    return {
      settings: record ? normalize(record) : { ...DEFAULT_SETTINGS },
      recordId: record?.id || '',
    };
  } catch (error) {
    return { settings: { ...DEFAULT_SETTINGS }, recordId: '' };
  }
}

// User-level drilling preferences: card sources, session length, saved per account.
export default function useSettings() {
  const [settings, setSettings] = useState({ ...DEFAULT_SETTINGS });
  const [recordId, setRecordId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      const result = await loadSettings();
      if (!alive) return;
      setSettings(result.settings);
      setRecordId(result.recordId);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const save = useCallback(
    async (patch) => {
      const merged = { ...settings, ...patch };
      setSettings(merged);
      setSaving(true);
      setError('');
      try {
        const me = await base44.auth.me();
        if (!me?.id) throw new Error('Not signed in');
        if (recordId) {
          await base44.entities.UserSettings.update(recordId, patch);
        } else {
          const created = await base44.entities.UserSettings.create(merged);
          setRecordId(created.id);
        }
      } catch (e) {
        setError('Could not save that change.');
      } finally {
        setSaving(false);
      }
    },
    [settings, recordId]
  );

  return { settings, loading, saving, error, save };
}