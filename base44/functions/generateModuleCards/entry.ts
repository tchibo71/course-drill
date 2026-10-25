import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { CARD_FORMAT_RULES, CARD_OUTPUT_SCHEMA, normalizeCards } from '../../shared/cardShape.ts';

const MIN_CARDS = 10;
const MAX_CARDS = 15;

const line = (label, items) =>
  items && items.length ? `${label}: ${items.map((i) => `• ${i}`).join('  ')}` : `${label}: none listed`;

function inventory(extraction) {
  const ex = extraction || {};
  return [
    line('KEY FACTS', ex.key_facts),
    line('NUMBERS WITH UNITS', ex.numbers),
    line('RULES', ex.rules),
    line('FORMULAS', ex.formulas),
    line('PROCEDURES', ex.procedures),
    line('SYMPTOM → CAUSE', ex.symptom_causes),
    line('ONE PATTERN TO REMEMBER', ex.key_patterns),
  ].join('\n');
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const moduleId = typeof body.module_id === 'string' ? body.module_id.trim() : '';
    if (!moduleId) return Response.json({ error: 'A module is required.' }, { status: 400 });

    const module = await base44.entities.Module.get(moduleId).catch(() => null);
    if (!module) return Response.json({ error: 'Module not found.' }, { status: 404 });
    if (!module.source_text) {
      return Response.json({ error: 'This module has no source text to build cards from.' }, { status: 422 });
    }

    await base44.entities.Module.update(moduleId, { generation_status: 'generating', generation_message: '' });

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: `Build an active-recall drilling deck for one lesson module of a technical course.

COURSE: ${module.course_name || ''}
MODULE: ${module.title}
WHAT IT TEACHES: ${module.summary || ''}

DRILLING INVENTORY pulled from this module — every entry here is examinable and should end up covered by a card:
${inventory(module.extraction)}

SOURCE MATERIAL (verbatim excerpt of the course document — the ONLY material these cards may draw on):
"""
${module.source_text}
"""

METHOD — work concept by concept, not card by card:
1. Pick the ${MIN_CARDS <= 10 ? 4 : 5} to 5 most important concepts in the inventory. A concept is one rule, one figure with its unit, one formula, one procedure, one symptom-to-cause pattern, or one "pattern to remember".
2. For EACH concept write 2-3 cards of DIFFERENT types, so the same idea has to be recalled in more than one way. A concept built on a number should get a multiple_choice and a cloze. A concept built on a procedure or a symptom-to-cause pattern should get a free_response and an essay.
3. Then add at least 2 connecting cards that tie this module's material to another part of the same course subject — a process further downstream or upstream, or a code requirement meeting field practice.

Write between ${MIN_CARDS} and ${MAX_CARDS} cards in total. Set "variant" to "standard" for every type other than connecting; for the connecting cards use "multi_select" for one and "free_response" or "cloze" for the others.

Where the material contains a "pattern to remember" or a symptom-to-cause pairing, make sure at least one card asks the learner to state it or to diagnose from the symptom.

${CARD_FORMAT_RULES}`,
      response_json_schema: CARD_OUTPUT_SCHEMA,
    });

    const cards = normalizeCards(result?.cards, {
      course_id: module.course_id,
      course_name: module.course_name,
      block_id: module.block_id,
      module_id: module.id,
      module_title: module.title,
      source_type: 'uploaded_pdf',
      source_text: (module.source_text || '').slice(0, 600),
      scope: 'module',
      verification_status: 'unverified',
    });

    if (!cards.length) {
      await base44.entities.Module.update(moduleId, {
        generation_status: 'error',
        generation_message: 'No usable cards came back. Try generating again.',
      });
      return Response.json({ error: 'No usable cards were produced for this module.' }, { status: 502 });
    }

    const created = await base44.entities.Card.bulkCreate(cards);

    const moduleTotal = await base44.entities.Card.count({ module_id: moduleId });
    await base44.entities.Module.update(moduleId, {
      generation_status: 'ready',
      generation_message: '',
      card_count: moduleTotal,
    });

    if (module.block_id) {
      const [blockTotal, supplementals] = await Promise.all([
        base44.entities.Card.count({ block_id: module.block_id }),
        base44.entities.Card.count({ block_id: module.block_id, source_type: 'supplemental' }),
      ]);
      await base44.entities.Block.update(module.block_id, {
        card_count: blockTotal,
        supplemental_count: supplementals,
      });
    }

    return Response.json({ module_id: module.id, created: created.length });
  } catch (error) {
    return Response.json({ error: error.message || 'Card generation failed.' }, { status: 500 });
  }
}