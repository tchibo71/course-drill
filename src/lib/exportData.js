import { base44 } from '@/api/base44Client';

const asItems = (result) => (Array.isArray(result) ? result : result?.items || []);

const cell = (value) => {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const toCsv = (rows, columns) =>
  [columns.join(','), ...rows.map((row) => columns.map((column) => cell(row[column])).join(','))].join('\n');

export function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Walks every page and de-duplicates by id, so a repeated page can never double-count.
async function pageThrough(fetchPage, maxPages = 12) {
  const seen = new Map();
  let cursor;
  for (let page = 0; page < maxPages; page += 1) {
    const result = await fetchPage(cursor);
    const items = asItems(result);
    items.forEach((item) => {
      if (item?.id && !seen.has(item.id)) seen.set(item.id, item);
    });
    if (!result?.has_more || !items.length) break;
    cursor = result?.next_cursor;
    if (!cursor) break;
  }
  return Array.from(seen.values());
}

const loadCards = (query, limit = 300) =>
  pageThrough((cursor) => base44.entities.Card.filter(query, { limit, ...(cursor ? { cursor } : {}) }));

const stamp = () => new Date().toISOString().slice(0, 10);

const shortDate = (value) => (value ? String(value).slice(0, 10) : '');

const slug = (value) =>
  String(value || 'deck')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'deck';

const PROGRESS_COLUMNS = [
  'card',
  'type',
  'course',
  'block',
  'module',
  'source',
  'streak',
  'status',
  'accuracy',
  'interval_days',
  'due_date',
  'reviews',
  'correct_reviews',
  'lapses',
  'last_grade',
  'last_reviewed',
];

// Every reviewed card with its schedule, as a spreadsheet-ready CSV.
export async function exportProgress() {
  const [progress, cards, blockPage] = await Promise.all([
    pageThrough((cursor) => base44.entities.CardProgress.list({ limit: 500, ...(cursor ? { cursor } : {}) })),
    loadCards({ active: true }),
    base44.entities.Block.list({ sort: 'position', limit: 200 }),
  ]);

  const cardMap = new Map(cards.map((card) => [card.id, card]));
  const blockTitles = new Map(asItems(blockPage).map((block) => [block.id, block.title]));

  const rows = progress.map((record) => {
    const card = cardMap.get(record.card_id) || {};
    const streak = record.streak || 0;
    return {
      card: card.prompt || '',
      type: card.type || '',
      course: card.course_name || '',
      block: blockTitles.get(record.block_id) || '',
      module: card.module_title || '',
      source: card.source_type || '',
      streak,
      status: streak >= 3 ? 'mastered' : streak > 0 ? 'learning' : 'review',
      accuracy: record.accuracy ?? 0,
      interval_days: record.interval_days ?? '',
      due_date: shortDate(record.due_date),
      reviews: record.total_reviews ?? 0,
      correct_reviews: record.correct_reviews ?? 0,
      lapses: record.lapses ?? 0,
      last_grade: record.last_grade || '',
      last_reviewed: shortDate(record.last_reviewed),
    };
  });

  downloadFile(`course-drill-progress-${stamp()}.csv`, toCsv(rows, PROGRESS_COLUMNS), 'text/csv');
  return rows.length;
}

// The cards themselves, as a portable JSON deck.
export async function exportDeck({ courseId = '', label = 'all courses' } = {}) {
  const query = { active: true, ...(courseId ? { course_id: courseId } : {}) };
  const cards = await loadCards(query);

  const payload = {
    app: 'Course Drill',
    exported_at: new Date().toISOString(),
    scope: label,
    card_count: cards.length,
    cards,
  };

  downloadFile(`course-drill-deck-${slug(label)}-${stamp()}.json`, JSON.stringify(payload, null, 2), 'application/json');
  return cards.length;
}