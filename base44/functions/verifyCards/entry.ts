import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const CHECK_SCHEMA = {
  type: 'object',
  properties: {
    results: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          card_id: { type: 'string' },
          supported: { type: 'boolean' },
          note: { type: 'string' },
        },
        required: ['card_id', 'supported'],
      },
    },
  },
  required: ['results'],
};

const MAX_CARDS_PER_MODULE = 15;
const MAX_MODULES_PER_RUN = 3;

// filter/list calls that pass an options object return a page, not an array.
const asItems = (result) => (Array.isArray(result) ? result : result?.items || []);

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const blockId = typeof body.block_id === 'string' ? body.block_id.trim() : '';
    const moduleId = typeof body.module_id === 'string' ? body.module_id.trim() : '';

    let cards = [];
    if (moduleId) {
      cards = asItems(await base44.entities.Card.filter({ module_id: moduleId, active: true }, { limit: 60 }));
    } else if (blockId) {
      cards = asItems(await base44.entities.Card.filter({ block_id: blockId, active: true }, { limit: 120 }));
    } else {
      const blocks = asItems(await base44.entities.Block.list({ sort: 'last_verified', limit: 2 }));
      const ids = blocks.map((b) => b.id);
      if (!ids.length) return Response.json({ checked: 0, flagged: 0, blocks: [] });
      cards = asItems(
        await base44.entities.Card.filter({ block_id: { $in: ids }, active: true }, { limit: 240 })
      );
    }

    // Supplemental cards are grounded in their cited external source, not the upload.
    const checkable = cards.filter((c) => c.source_type !== 'supplemental');
    if (!checkable.length) {
      return Response.json({ checked: 0, flagged: 0, blocks: [], message: 'Nothing to verify.' });
    }

    const byModule = new Map();
    for (const card of checkable) {
      const key = card.module_id || 'unassigned';
      if (!byModule.has(key)) byModule.set(key, []);
      byModule.get(key).push(card);
    }

    const moduleIds = Array.from(byModule.keys()).slice(0, MAX_MODULES_PER_RUN);
    const modules = moduleIds.length
      ? asItems(await base44.entities.Module.filter({ id: { $in: moduleIds } }, { limit: MAX_MODULES_PER_RUN }))
      : [];
    const moduleMap = new Map(modules.map((m) => [m.id, m]));

    const updates = [];
    const touchedBlocks = new Set();
    let checked = 0;
    let flagged = 0;

    for (const mid of moduleIds) {
      const mod = moduleMap.get(mid);
      if (!mod || !mod.source_text) continue;

      const batch = byModule.get(mid).slice(0, MAX_CARDS_PER_MODULE);
      const listing = batch
        .map(
          (c, i) =>
            `${i + 1}. card_id: ${c.id}\n   type: ${c.type}\n   question: ${c.prompt}\n   claimed answer: ${c.answer}`
        )
        .join('\n');

      const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt: `You are auditing auto-generated flashcards against the source document they were supposedly built from. Your job is to catch cards the document cannot support.

SOURCE EXCERPT (this is an excerpt, not necessarily the whole document) for the module "${mod.title}":
"""
${mod.source_text.slice(0, 4000)}
"""

CARDS TO AUDIT:
${listing}

For every card decide "supported":
- true when the card's claim is consistent with the source excerpt, or is a reasonable, uncontroversial generalisation of the subject matter it belongs to (${mod.course_name || 'technical training'}).
- false ONLY when the card contradicts the source excerpt, states a specific figure, rule or clause that appears nowhere in the excerpt and cannot be trusted, or is about a different subject entirely.

Be conservative: an excerpt is not the whole document, so do not flag a card merely because its wording does not appear verbatim. Only flag real contradictions, unsupported hard numbers, or off-topic cards.

"note": when supported is false, one sentence naming the unsupported claim. When true, leave it empty.`,
        response_json_schema: CHECK_SCHEMA,
      });

      const results = Array.isArray(result?.results) ? result.results : [];
      const verdicts = new Map(results.map((r) => [String(r.card_id), r]));

      for (const card of batch) {
        const verdict = verdicts.get(card.id);
        const supported = verdict ? Boolean(verdict.supported) : true;
        if (!verdict) continue;
        checked += 1;
        if (!supported) flagged += 1;
        if (card.block_id) touchedBlocks.add(card.block_id);
        updates.push({
          id: card.id,
          verification_status: supported ? 'verified' : 'flagged',
          verification_note: supported ? '' : String(verdict.note || 'Not supported by the source document.'),
          verified_at: new Date().toISOString(),
        });
      }
    }

    if (updates.length) await base44.entities.Card.bulkUpdate(updates);

    const stamp = new Date().toISOString();
    for (const bid of touchedBlocks) {
      const total = await base44.entities.Card.count({ block_id: bid, verification_status: 'flagged' });
      await base44.entities.Block.update(bid, { flagged_count: total, last_verified: stamp });
    }

    return Response.json({ checked, flagged, blocks: Array.from(touchedBlocks) });
  } catch (error) {
    return Response.json({ error: error.message || 'Verification failed.' }, { status: 500 });
  }
}