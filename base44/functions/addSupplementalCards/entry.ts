import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { CARD_FORMAT_RULES, CARD_OUTPUT_SCHEMA, normalizeCards } from '../../shared/cardShape.ts';

const MAX_SUPPLEMENTAL = 4;

const GAP_SCHEMA = {
  type: 'object',
  properties: {
    gaps: { type: 'array', items: { type: 'string' } },
    cards: CARD_OUTPUT_SCHEMA.properties.cards,
  },
  required: ['gaps', 'cards'],
};

const asItems = (result) => (Array.isArray(result) ? result : result?.items || []);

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

    const existing = asItems(
      await base44.entities.Card.filter({ module_id: moduleId, active: true }, { limit: 40 })
    );
    const alreadyCovered = existing
      .map((c) => `• [${c.type}] ${String(c.prompt || '').slice(0, 140)}`)
      .join('\n');

    const ex = module.extraction || {};
    const inventory = ['key_facts', 'numbers', 'rules', 'formulas', 'procedures', 'symptom_causes', 'key_patterns']
      .map((k) => (Array.isArray(ex[k]) && ex[k].length ? `${k}: ${ex[k].join(' | ')}` : ''))
      .filter(Boolean)
      .join('\n');

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      add_context_from_internet: true,
      model: 'gemini_3_flash',
      prompt: `You are strengthening a technical training module with supplemental drilling cards drawn from authoritative public sources. Correctness and provenance matter more than volume.

COURSE: ${module.course_name || ''}
MODULE: ${module.title}
MODULE SUMMARY: ${module.summary || ''}
${focus ? `GAP THE TRAINER NAMED: ${focus}` : ''}

WHAT THE UPLOADED DOCUMENT ALREADY CONTAINS:
${inventory || '(no structured inventory)'}

CARDS THAT ALREADY EXIST FOR THIS MODULE:
${alreadyCovered || '(none yet)'}

STEP 1 — find the gaps. Look for concepts that matter for this subject and are thin, missing, or stated without the number, threshold or step order that makes them usable: state environmental and health rules (for example TDEC in Tennessee), OSHA, CPSC, ANSI/OPEI, SSSA, NRCS, USDA, EPA, manufacturer service manuals, and peer-reviewed or extension-service summaries. Return at most 4 short gap statements in "gaps". Do not list a gap that the existing cards already cover well.

STEP 2 — write AT MOST ${MAX_SUPPLEMENTAL} cards, one per gap, that genuinely add drilling value. Leave "gaps" entries without a card if you cannot source one properly.

Every card MUST have:
- "source_citation": the publishing body and the document or rule it comes from, e.g. "TDEC Rule 0400-15-01", "OSHA 29 CFR 1926 Subpart P", "ANSI/OPEI B71.1", "NRCS Soil Survey Handbook".
- "source_url": a real https URL on the publisher's own domain, only if you are confident it exists. Leave it empty rather than guessing — a fabricated link is worse than no link.
- "source_text": the specific sourced fact or figure the card is built on.

ABSOLUTE RULE: never invent a regulation number, a threshold, a clause or a citation. If you cannot attribute a figure to a real source, drop the card. It is correct and expected to return fewer than ${MAX_SUPPLEMENTAL} cards.

Prefer numbers with units, threshold values, required clearances, testing methods, step order, and the reason a rule exists.

${CARD_FORMAT_RULES}`,
      response_json_schema: GAP_SCHEMA,
    });

    const gaps = (Array.isArray(result?.gaps) ? result.gaps : [])
      .map((g) => (typeof g === 'string' ? g.trim().slice(0, 300) : ''))
      .filter(Boolean)
      .slice(0, 4);

    const normalized = normalizeCards(result?.cards, {
      course_id: module.course_id,
      course_name: module.course_name,
      block_id: module.block_id,
      module_id: module.id,
      module_title: module.title,
      source_type: 'supplemental',
      source_text: '',
      scope: 'module',
      verification_status: 'unverified',
    });

    // No citation, no card. A supplemental card without a real source is worse than none.
    const usable = normalized
      .filter((card) => card.source_citation && card.source_citation.length > 3)
      .map((card) => ({
        ...card,
        source_url: /^https:\/\/\S+$/i.test(card.source_url || '') ? card.source_url : '',
        verification_note: '',
      }))
      .slice(0, MAX_SUPPLEMENTAL);

    if (!usable.length) {
      await base44.entities.Module.update(moduleId, { identified_gaps: gaps });
      return Response.json({
        module_id: module.id,
        created: 0,
        gaps,
        message: 'No supplemental card could be tied to a real source, so none were added.',
      });
    }

    const created = await base44.entities.Card.bulkCreate(usable);

    const [moduleTotal, moduleSupp] = await Promise.all([
      base44.entities.Card.count({ module_id: moduleId }),
      base44.entities.Card.count({ module_id: moduleId, source_type: 'supplemental' }),
    ]);
    await base44.entities.Module.update(moduleId, {
      identified_gaps: gaps,
      card_count: moduleTotal,
      supplemental_count: moduleSupp,
    });

    if (module.block_id) {
      const [blockTotal, blockSupp] = await Promise.all([
        base44.entities.Card.count({ block_id: module.block_id }),
        base44.entities.Card.count({ block_id: module.block_id, source_type: 'supplemental' }),
      ]);
      await base44.entities.Block.update(module.block_id, {
        card_count: blockTotal,
        supplemental_count: blockSupp,
      });
    }

    return Response.json({ module_id: module.id, created: created.length, gaps });
  } catch (error) {
    return Response.json({ error: error.message || 'Supplemental generation failed.' }, { status: 500 });
  }
}