import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { SRS } from '@/lib/srs';

const asItems = (result) => (Array.isArray(result) ? result : result?.items || []);

const sumProgress = (items, keyField) => {
  const map = {};
  for (const item of items) {
    const key = item[keyField];
    if (!key) continue;
    if (!map[key]) map[key] = { tracked: 0, mastered: 0, accuracyTotal: 0 };
    map[key].tracked += 1;
    if ((item.streak || 0) >= SRS.MASTERY_STREAK) map[key].mastered += 1;
    map[key].accuracyTotal += Number(item.accuracy) || 0;
  }
  return map;
};

const shape = (raw, totals) => {
  const out = {};
  for (const key of Object.keys(raw)) {
    const s = raw[key];
    const total = totals.get(key) || s.tracked;
    out[key] = {
      tracked: s.tracked,
      mastered: s.mastered,
      accuracy: s.tracked ? Math.round(s.accuracyTotal / s.tracked) : 0,
      mastery: total ? Math.round((s.mastered / total) * 100) : 0,
    };
  }
  return out;
};

// Per-module and per-block accuracy + SRS mastery for the progress screen.
export default function useMasteryBreakdown() {
  const [state, setState] = useState({
    loading: true,
    blocks: [],
    modules: [],
    byBlock: {},
    byModule: {},
    totals: { tracked: 0, mastered: 0, accuracy: 0 },
  });

  useEffect(() => {
    let alive = true;
    (async () => {
      const [blockList, moduleList, cardByBlock, cardByModule] = await Promise.all([
        base44.entities.Block.list({ sort: 'created_date', limit: 200 }),
        base44.entities.Module.list({ sort: 'position', limit: 500 }),
        base44.entities.Card.aggregate({ query: { active: true }, groupBy: 'block_id' }),
        base44.entities.Card.aggregate({ query: { active: true }, groupBy: 'module_id' }),
      ]);

      const progress = [];
      let cursor;
      for (let i = 0; i < 8; i += 1) {
        const page = await base44.entities.CardProgress.list({ limit: 500, cursor });
        progress.push(...asItems(page));
        if (!page?.has_more) break;
        cursor = page?.next_cursor;
      }

      if (!alive) return;

      const cardsByBlock = new Map((cardByBlock?.rows || []).map((r) => [r.block_id, r.count || 0]));
      const cardsByModule = new Map((cardByModule?.rows || []).map((r) => [r.module_id, r.count || 0]));

      const blockRaw = sumProgress(progress, 'block_id');
      const moduleRaw = sumProgress(progress, 'module_id');

      const totals = { tracked: 0, mastered: 0, accuracy: 0 };
      let accuracyTotal = 0;
      for (const p of progress) {
        totals.tracked += 1;
        if ((p.streak || 0) >= SRS.MASTERY_STREAK) totals.mastered += 1;
        accuracyTotal += Number(p.accuracy) || 0;
      }
      totals.accuracy = totals.tracked ? Math.round(accuracyTotal / totals.tracked) : 0;

      setState({
        loading: false,
        blocks: asItems(blockList),
        modules: asItems(moduleList),
        byBlock: shape(blockRaw, cardsByBlock),
        byModule: shape(moduleRaw, cardsByModule),
        totals,
      });
    })().catch(() => {
      if (alive) setState((prev) => ({ ...prev, loading: false }));
    });
    return () => {
      alive = false;
    };
  }, []);

  return state;
}