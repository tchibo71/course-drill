import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { CARD_FORMAT_RULES, CARD_OUTPUT_SCHEMA, normalizeCards } from '../../shared/cardShape.ts';

const MIN_CARDS = 8;
const MAX_CARDS = 14;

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

SOURCE MATERIAL (verbatim excerpt of the course document — the only material these cards may draw on):
"""
${module.source_text}
"""

Write between ${MIN_CARDS} and ${MAX_CARDS} cards. Cover the module's concepts, principles, rules, numbers, procedures and patterns, not trivia. Work the material hard: hit the definitions, the numeric limits, the order of steps, the things people get wrong, and the reason a rule exists.

You MUST include all five card types, roughly: 3 multiple_choice, 2 free_response, 2 cloze, 2 essay, 2 connecting. Make at least one of the "connecting" cards variant "multi_select" and the rest "free_response" or "cloze". Set "variant" to "standard" for every type other than connecting.

A "connecting" card must link this module's material to something concrete in the same course subject: another module's process, a system further downstream or upstream, or a code requirement interacting with field practice. It must be answerable by reasoning from the material, never by guesswork.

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
      source_text: module.summary || '',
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
      const blockTotal = await base44.entities.Card.count({ block_id: module.block_id });
      const supplementals = await base44.entities.Card.count({
        block_id: module.block_id,
        source_type: 'supplemental',
      });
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