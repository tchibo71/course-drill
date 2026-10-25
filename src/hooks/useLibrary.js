import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

const EMPTY = { totalCards: 0, mastered: 0, learning: 0, tracked: 0, fresh: 0, due: 0, flagged: 0, mastery: 0 };
const EMPTY_COURSE = { cards: 0, blocks: 0, modules: 0, tracked: 0, mastered: 0, due: 0, mastery: 0 };

const rowsToMap = (rows, field) =>
  new Map((Array.isArray(rows) ? rows : []).map((r) => [r[field], r.count || 0]));

// Shared library view: the course list plus per-course totals from server-side aggregation.
// Pass { withBlocks: true } to also get every block with its own mastery, for the dashboard.
export default function useLibrary({ withBlocks = false } = {}) {
  const [courses, setCourses] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [stats, setStats] = useState(EMPTY);
  const [perCourse, setPerCourse] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      const now = new Date().toISOString();
      const [
        coursePage,
        cardRows,
        blockRows,
        moduleRows,
        trackedRows,
        masteredRows,
        dueRows,
        flagged,
        blockPage,
        blockCards,
        blockTracked,
        blockMastered,
        blockDue,
      ] = await Promise.all([
        base44.entities.Course.list({ sort: 'position', limit: 60 }),
        base44.entities.Card.aggregate({ query: { active: true }, groupBy: 'course_id' }),
        base44.entities.Block.aggregate({ groupBy: 'course_id' }),
        base44.entities.Module.aggregate({ groupBy: 'course_id' }),
        base44.entities.CardProgress.aggregate({ groupBy: 'course_id' }),
        base44.entities.CardProgress.aggregate({ query: { streak: { $gte: 3 } }, groupBy: 'course_id' }),
        base44.entities.CardProgress.aggregate({
          query: { due_date: { $lte: now } },
          groupBy: 'course_id',
        }),
        base44.entities.Card.count({ verification_status: 'flagged' }),
        withBlocks
          ? base44.entities.Block.list({ sort: '-created_date', limit: 200 })
          : Promise.resolve({ items: [] }),
        withBlocks
          ? base44.entities.Card.aggregate({ query: { active: true }, groupBy: 'block_id' })
          : Promise.resolve({ rows: [] }),
        withBlocks
          ? base44.entities.CardProgress.aggregate({ groupBy: 'block_id' })
          : Promise.resolve({ rows: [] }),
        withBlocks
          ? base44.entities.CardProgress.aggregate({ query: { streak: { $gte: 3 } }, groupBy: 'block_id' })
          : Promise.resolve({ rows: [] }),
        withBlocks
          ? base44.entities.CardProgress.aggregate({
              query: { due_date: { $lte: now } },
              groupBy: 'block_id',
            })
          : Promise.resolve({ rows: [] }),
      ]);

      if (!alive) return;

      const cards = rowsToMap(cardRows?.rows, 'course_id');
      const counts = rowsToMap(blockRows?.rows, 'course_id');
      const modules = rowsToMap(moduleRows?.rows, 'course_id');
      const tracked = rowsToMap(trackedRows?.rows, 'course_id');
      const mastered = rowsToMap(masteredRows?.rows, 'course_id');
      const dueTracked = rowsToMap(dueRows?.rows, 'course_id');

      const list = coursePage?.items || [];
      const per = {};
      const totals = { ...EMPTY };

      for (const course of list) {
        const c = cards.get(course.id) || 0;
        const t = tracked.get(course.id) || 0;
        const m = mastered.get(course.id) || 0;
        const fresh = Math.max(0, c - t);
        const due = (dueTracked.get(course.id) || 0) + fresh;
        per[course.id] = {
          ...EMPTY_COURSE,
          cards: c,
          blocks: counts.get(course.id) || 0,
          modules: modules.get(course.id) || 0,
          tracked: t,
          mastered: m,
          due,
          mastery: c ? Math.round((m / c) * 100) : 0,
        };
        totals.totalCards += c;
        totals.mastered += m;
        totals.tracked += t;
        totals.fresh += fresh;
        totals.due += due;
      }
      totals.learning = Math.max(0, totals.tracked - totals.mastered);
      totals.mastery = totals.totalCards ? Math.round((totals.mastered / totals.totalCards) * 100) : 0;
      totals.flagged = flagged || 0;

      const perBlockCards = rowsToMap(blockCards?.rows, 'block_id');
      const perBlockTracked = rowsToMap(blockTracked?.rows, 'block_id');
      const perBlockMastered = rowsToMap(blockMastered?.rows, 'block_id');
      const perBlockDue = rowsToMap(blockDue?.rows, 'block_id');

      const blockList = (blockPage?.items || []).map((block) => {
        const total = perBlockCards.get(block.id) || 0;
        const masteredInBlock = perBlockMastered.get(block.id) || 0;
        const fresh = Math.max(0, total - (perBlockTracked.get(block.id) || 0));
        return {
          ...block,
          cards: total,
          mastered: masteredInBlock,
          due: fresh + (perBlockDue.get(block.id) || 0),
          mastery: total ? Math.round((masteredInBlock / total) * 100) : 0,
        };
      });

      setCourses(list);
      setBlocks(blockList);
      setPerCourse(per);
      setStats(totals);
      setLoading(false);
    })().catch(() => {
      if (alive) setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [withBlocks]);

  return { courses, blocks, perCourse, stats, loading };
}