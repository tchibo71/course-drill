import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { CARD_FORMAT_RULES, CARD_OUTPUT_SCHEMA, normalizeCards } from '../../shared/cardShape.ts';

const MAX_CARDS = 6;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const moduleId = typeof body.module_id === 'string' ? body.module_id.trim() : '';
    const focus = typeof body.focus === 'string' ? body.focus.trim().slice(0, 300) : '';
    if (!moduleId) return Response.json({ error: 'A module is required.' }, { status: 400 });

    const module = await base44.entities.Module.get(moduleId).catch(() => null);
    if (!module) return Response.json({ error: 'Module not found.' }, { status: 404 });

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      add_context_from_internet: true,
      model: 'gemini_3_flash',
      prompt: `You are adding supplemental drilling cards to a technical course module, using authoritative public sources. This is used for trades and land-management training, so correctness and provenance matter more than volume.

COURSE: ${module.course_name || ''}
MODULE: ${module.title}
MODULE SUMMARY: ${module.summary || ''}
${focus ? `GAP TO FILL (the uploaded document is thin here): ${focus}` : ''}

EXCERPT FROM THE UPLOADED DOCUMENT (use it to see what is already covered, and do not simply repeat it):
"""
${(module.source_text || '').slice(0, 3000)}
"""

Search the web for authoritative material that strengthens this module: state environmental and health rules (for example TDEC), OSHA, CPSC, ANSI/OPEI, SSSA, NRCS, USDA, EPA, manufacturer service manuals, and peer-reviewed or extension-service summaries. Prefer primary sources over blogs, forums or content farms.

Write up to ${MAX_CARDS} supplemental cards that add real drilling value: exact numeric limits, required clearances, step order, testing methods, safety thresholds, or the reason a rule exists. If the document already covers a point well, do not repeat it.

For every card:
- "source_citation": the publishing body and document name, e.g. "TDEC Rule 0400-15-01", "OSHA 29 CFR 1926 Subpart P", "NRCS Soil Survey Handbook".
- "source_url": a real, specific https URL on that publisher's own domain. If you cannot confirm a working URL, leave it empty rather than guessing — a wrong link is worse than none.
- "source_text": the specific fact or figure the card is built on.

Do not invent regulations, numbers, or clauses. If a figure cannot be sourced, leave it out.

${CARD_FORMAT_RULES}`,
      response_json_schema: CARD_OUTPUT_SCHEMA,
    });

    const cards = normalizeCards(result?.cards, {
      course_id: module.course_id,
      course_name: module.course_name,
      block_id: module.block_id,
      module_id: module.id,
      module_title: module.title,
      source_type: 'supplemental',
      verification_status: 'verified',
    }).map((card) => ({
      ...card,
      verification_note: card.source_citation
        ? `Supplemental card — grounded in ${card.source_citation}.`
        : 'Supplemental card — external source.',
    }));

    if (!cards.length) {
      return Response.json({ error: 'No supplemental cards were produced for this module.' }, { status: 502 });
    }

    const created = await base44.entities.Card.bulkCreate(cards);

    const moduleTotal = await base44.entities.Card.count({ module_id: moduleId });
    const moduleSupp = await base44.entities.Card.count({ module_id: moduleId, source_type: 'supplemental' });
    await base44.entities.Module.update(moduleId, {
      card_count: moduleTotal,
      supplemental_count: moduleSupp,
    });

    if (module.block_id) {
      const blockTotal = await base44.entities.Card.count({ block_id: module.block_id });
      const blockSupp = await base44.entities.Card.count({
        block_id: module.block_id,
        source_type: 'supplemental',
      });
      await base44.entities.Block.update(module.block_id, {
        card_count: blockTotal,
        supplemental_count: blockSupp,
      });
    }

    return Response.json({ module_id: module.id, created: created.length });
  } catch (error) {
    return Response.json({ error: error.message || 'Supplemental generation failed.' }, { status: 500 });
  }
}