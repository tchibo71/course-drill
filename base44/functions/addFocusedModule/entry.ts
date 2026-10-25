import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { EXTRACTION_SCHEMA, MAX_LIST_ITEMS, shapeExtraction } from '../../shared/moduleShape.ts';

const MAX_SOURCE_CHARS = 6000;
const MAX_MODULES = 200;

const MODULE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    summary: { type: 'string' },
    source_text: { type: 'string' },
    extraction: EXTRACTION_SCHEMA,
  },
  required: ['title', 'summary', 'source_text'],
};

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const blockId = typeof body.block_id === 'string' ? body.block_id.trim() : '';
    const focus = typeof body.focus === 'string' ? body.focus.trim().slice(0, 400) : '';
    const wantedTitle = typeof body.title === 'string' ? body.title.trim().slice(0, 180) : '';

    if (!blockId) return Response.json({ error: 'A block is required.' }, { status: 400 });
    if (!focus) return Response.json({ error: 'A focus is required.' }, { status: 400 });

    const block = await base44.entities.Block.get(blockId).catch(() => null);
    if (!block) return Response.json({ error: 'Block not found.' }, { status: 404 });
    if (!block.source_file_uri) {
      return Response.json({ error: 'This block has no stored document to build from.' }, { status: 422 });
    }

    let fileUrl = '';
    try {
      const signed = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({
        file_uri: block.source_file_uri,
        expires_in: 3600,
      });
      fileUrl = signed?.signed_url || '';
    } catch (e) {
      fileUrl = '';
    }
    if (!fileUrl) {
      return Response.json({ error: 'The stored document could not be re-read. Upload it again.' }, { status: 400 });
    }

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: `You are adding ONE more drilling module to a course document that has already been split into its lesson modules. The whole document is attached.

BUILD A MODULE FOR THIS FOCUS, AND NOTHING ELSE:
${focus}

Read the entire document before answering and gather EVERY item in it that belongs to that focus — such material is usually scattered across sections, so follow the subject rather than the page order. Leave out everything that is not part of the focus.

Return:
- "title": a short name for the module naming the focus, e.g. "Definitions — terms A to F".
- "summary": two sentences naming what this module lets a learner drill.
- "source_text": the raw text that carries the focus, copied VERBATIM (never paraphrase, never summarise), up to ${MAX_SOURCE_CHARS} characters. Keep each item's own wording, units and figures exactly as the document writes them. This text is the only thing card generation and verification will see, so it must carry the module's real substance.
- "extraction": the drilling inventory for this focus, exactly as the document states it, keeping units and figures exactly as written. Each list holds at most ${MAX_LIST_ITEMS} entries, shortest useful form, and may be empty if the focus genuinely has none.
  - "key_facts": for a definitions focus, one entry per term written as "term → the meaning the document gives it"; otherwise the facts, definitions and distinctions worth memorising.
  - "numbers": every hard number WITH its unit and what it applies to.
  - "rules": regulatory or procedural rules, named where the document names them.
  - "formulas": any formula, ratio or sizing calculation, written out including its variables and units.
  - "procedures": ordered steps for a task, in the document's own order.
  - "symptom_causes": symptom-to-cause patterns, written as "symptom → likely cause".
  - "key_patterns": the "one pattern to remember" statements for this focus.

Subject area: ${block.course_name || ''}. Use the document's own terminology and units exactly as written. If the document holds nothing for this focus, return an empty "source_text".`,
      file_urls: [fileUrl],
      response_json_schema: MODULE_SCHEMA,
    });

    const title = (wantedTitle || (typeof result?.title === 'string' ? result.title.trim() : '')).slice(0, 180);
    const sourceText =
      typeof result?.source_text === 'string' ? result.source_text.trim().slice(0, MAX_SOURCE_CHARS) : '';
    if (!title || !sourceText) {
      return Response.json(
        { error: 'This document has nothing for that focus. Try naming a different one.' },
        { status: 422 }
      );
    }

    const existing = await base44.entities.Module.filter({ block_id: blockId }, { sort: 'position', limit: MAX_MODULES });
    const brothers = existing?.items || [];
    const position = brothers.length ? Math.max(...brothers.map((m) => Number(m.position) || 0)) + 1 : 0;

    const module = await base44.entities.Module.create({
      course_id: block.course_id,
      course_name: block.course_name || '',
      block_id: blockId,
      block_title: block.title || '',
      title,
      summary: typeof result?.summary === 'string' ? result.summary.trim().slice(0, 900) : '',
      source_text: sourceText,
      extraction: shapeExtraction(result?.extraction),
      identified_gaps: [],
      position,
      card_count: 0,
      supplemental_count: 0,
      connecting_count: 0,
      generation_status: 'pending',
    });

    await base44.entities.Block.update(blockId, { module_count: brothers.length + 1 });

    return Response.json({ module_id: module.id, module_title: module.title, position: module.position });
  } catch (error) {
    return Response.json({ error: error.message || 'That module could not be built.' }, { status: 500 });
  }
}