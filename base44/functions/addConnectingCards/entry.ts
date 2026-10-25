import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { CARD_FORMAT_RULES, CARD_OUTPUT_SCHEMA, normalizeCards } from '../../shared/cardShape.ts';

const MIN_CARDS = 3;
const MAX_CARDS = 6;
const MAX_PARTNER_MODULES = 8;

const asItems = (result) => (Array.isArray(result) ? result : result?.items || []);

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const blockId = typeof body.block_id === 'string' ? body.block_id.trim() : '';
    const partnerCourseId = typeof body.partner_course_id === 'string' ? body.partner_course_id.trim() : '';
    if (!blockId) return Response.json({ error: 'A block is required.' }, { status: 400 });

    const block = await base44.entities.Block.get(blockId).catch(() => null);
    if (!block) return Response.json({ error: 'Block not found.' }, { status: 404 });

    const ownModules = asItems(
      await base44.entities.Module.filter({ block_id: blockId }, { sort: 'position', limit: 24 })
    ).filter((m) => m.source_text);

    if (ownModules.length < 2) {
      return Response.json(
        { error: 'This block needs at least two populated modules before connecting cards can be built.' },
        { status: 422 }
      );
    }

    let partnerModules = [];
    let partnerCourse = null;
    if (partnerCourseId) {
      partnerCourse = await base44.entities.Course.get(partnerCourseId).catch(() => null);
      partnerModules = asItems(
        await base44.entities.Module.filter({ course_id: partnerCourseId }, { limit: MAX_PARTNER_MODULES })
      ).filter((m) => m.source_text || m.summary);
    }

    const describe = (m, idx) =>
      `[${idx}] "${m.title}" — ${m.summary || ''}${
        Array.isArray(m.extraction?.key_patterns) && m.extraction.key_patterns.length
          ? ` Patterns: ${m.extraction.key_patterns.slice(0, 2).join('; ')}`
          : ''
      }`;

    const allModules = [...ownModules, ...partnerModules];
    const byTitle = new Map(allModules.map((m) => [m.title.toLowerCase().trim(), m]));

    const inventory = [
      `MODULES IN THIS BLOCK (${block.title}):`,
      ...ownModules.map((m, i) => describe(m, i + 1)),
      partnerModules.length ? `\nMODULES IN THE PARTNER COURSE (${partnerCourse?.name || ''}):` : '',
      ...partnerModules.map((m, i) => describe(m, ownModules.length + i + 1)),
    ]
      .filter(Boolean)
      .join('\n');

    const ownExcerpts = ownModules
      .map((m) => `— ${m.title} —\n${(m.source_text || '').slice(0, 900)}`)
      .join('\n\n');

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: `You are writing "connecting the dots" cards: active-recall cards that force a learner to integrate material ACROSS modules rather than recall a single module in isolation.

COURSE: ${block.course_name || ''}
BLOCK: ${block.title}

${inventory}

SOURCE EXCERPTS FROM THIS BLOCK'S MODULES:
"""
${ownExcerpts.slice(0, 6000)}
"""

Write between ${MIN_CARDS} and ${MAX_CARDS} connecting cards.

Every card MUST:
- link exactly TWO different modules (or, where a partner course is listed, one module from each). Name those modules exactly as written above in "linked_module_titles", using the exact title strings in the same order the card reasons through them.
- ask how the linked material interacts: what one system or property does to the other, why a change in one forces a change in the other, or where two rules collide on the same job. "How do soil properties affect septic design?" and "How does fastener grade relate to torque and safety?" are the shape wanted.
- be answerable by reasoning from the material, never by guesswork, and state the interaction rather than merely naming two topics.
- use type "connecting" with variant "free_response", "cloze", or "multi_select". Include at least one "multi_select" and at least one "free_response".
- quote the supporting sentences from BOTH linked modules in "source_text", separated by a blank line.

Do not write a connecting card that only restates one module's content, and do not pair two modules that share nothing.

${CARD_FORMAT_RULES}`,
      response_json_schema: CARD_OUTPUT_SCHEMA,
    });

    const normalized = normalizeCards(result?.cards, {
      course_id: block.course_id,
      course_name: block.course_name,
      block_id: block.id,
      module_id: '',
      module_title: '',
      source_type: 'uploaded_pdf',
      scope: 'cross_module',
      verification_status: 'unverified',
    });

    const ownIds = new Set(ownModules.map((m) => m.id));

    const linked = [];
    for (const card of normalized) {
      if (card.type !== 'connecting') continue;
      const titles = (card.linked_module_titles || [])
        .map((t) => byTitle.get(String(t).toLowerCase().trim()))
        .filter(Boolean);
      const unique = [];
      const seenIds = new Set();
      for (const m of titles) {
        if (seenIds.has(m.id)) continue;
        seenIds.add(m.id);
        unique.push(m);
      }
      if (unique.length < 2) continue;

      // Anchor the card on a module that actually belongs to this block.
      const anchor = unique.find((m) => ownIds.has(m.id));
      if (!anchor) continue;

      linked.push({
        ...card,
        module_id: anchor.id,
        module_title: anchor.title,
        linked_module_ids: unique.map((m) => m.id),
        linked_module_titles: unique.map((m) => m.title),
        source_text: unique
          .map((m) => `— ${m.title} —\n${(m.source_text || m.summary || '').slice(0, 700)}`)
          .join('\n\n')
          .slice(0, 1600),
      });
    }

    if (!linked.length) {
      return Response.json(
        { error: 'No connecting card could be tied to two real modules. Try again.' },
        { status: 502 }
      );
    }

    const created = await base44.entities.Card.bulkCreate(linked);

    const counts = await Promise.all(
      ownModules.map(async (m) => ({
        id: m.id,
        total: await base44.entities.Card.count({ module_id: m.id }),
        connecting: await base44.entities.Card.count({ module_id: m.id, scope: 'cross_module' }),
      }))
    );
    for (const c of counts) {
      await base44.entities.Module.update(c.id, { card_count: c.total, connecting_count: c.connecting });
    }

    const [blockTotal, blockConnecting] = await Promise.all([
      base44.entities.Card.count({ block_id: block.id }),
      base44.entities.Card.count({ block_id: block.id, scope: 'cross_module' }),
    ]);

    return Response.json({ block_id: block.id, created: created.length, block_total: blockTotal, block_connecting: blockConnecting });
  } catch (error) {
    return Response.json({ error: error.message || 'Connecting card generation failed.' }, { status: 500 });
  }
}