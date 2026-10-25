import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const MAX_MODULE_SOURCE_CHARS = 3800;
const MAX_MODULES = 24;
const MAX_LIST_ITEMS = 10;

const OUTLINE_SCHEMA = {
  type: 'object',
  properties: {
    document_title: { type: 'string' },
    modules: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          summary: { type: 'string' },
          source_text: { type: 'string' },
          extraction: {
            type: 'object',
            properties: {
              key_facts: { type: 'array', items: { type: 'string' } },
              numbers: { type: 'array', items: { type: 'string' } },
              rules: { type: 'array', items: { type: 'string' } },
              formulas: { type: 'array', items: { type: 'string' } },
              procedures: { type: 'array', items: { type: 'string' } },
              symptom_causes: { type: 'array', items: { type: 'string' } },
              key_patterns: { type: 'array', items: { type: 'string' } },
            },
          },
        },
        required: ['title', 'summary', 'source_text'],
      },
    },
  },
  required: ['modules'],
};

const cleanList = (value) =>
  (Array.isArray(value) ? value : [])
    .map((v) => (typeof v === 'string' ? v.trim().slice(0, 400) : ''))
    .filter(Boolean)
    .slice(0, MAX_LIST_ITEMS);

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const courseId = typeof body.course_id === 'string' ? body.course_id.trim() : '';
    const fileUri = typeof body.file_uri === 'string' ? body.file_uri.trim() : '';
    const fileName = typeof body.file_name === 'string' ? body.file_name.trim() : 'Document';
    const blockTitle = typeof body.block_title === 'string' ? body.block_title.trim() : '';

    if (!courseId) return Response.json({ error: 'A course is required.' }, { status: 400 });
    if (!fileUri) return Response.json({ error: 'A file is required.' }, { status: 400 });

    const course = await base44.entities.Course.get(courseId).catch(() => null);
    if (!course) return Response.json({ error: 'Course not found.' }, { status: 404 });

    let fileUrl = '';
    try {
      const signed = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({
        file_uri: fileUri,
        expires_in: 3600,
      });
      fileUrl = signed?.signed_url || '';
    } catch (e) {
      fileUrl = '';
    }
    if (!fileUrl) {
      return Response.json({ error: 'That file could not be read. Try uploading it again.' }, { status: 400 });
    }

    const outline = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: `You are building a drilling deck from a technical course document. Read the whole attached document before answering.

FIRST, split it into its natural lesson modules — one module per clearly separated lesson, unit, section or procedure block. Do not invent sections that are not in the document. Return at most ${MAX_MODULES} modules, in document order.

For each module return:
- "title": the module's own heading, cleaned up and kept short.
- "summary": two sentences naming the concepts, rules, numbers, procedures or patterns the module actually teaches.
- "source_text": the most card-worthy raw text from that module, copied VERBATIM (never paraphrase, never summarise), covering its key rules, figures, steps and definitions. Up to ${MAX_MODULE_SOURCE_CHARS} characters. This text is the only thing later card generation and verification will see, so it must carry the module's real substance — every number, unit, threshold and step order that matters.

- "extraction": the module's drilling inventory. Pull these out exactly as the document states them, keeping units and figures exactly as written. Each list holds at most ${MAX_LIST_ITEMS} entries, shortest useful form, and may be empty if the module genuinely has none.
  - "key_facts": facts, definitions and distinctions worth memorising.
  - "numbers": every hard number WITH its unit and what it applies to, e.g. "3 feet vertical separation to a limiting layer", "120 gallons per bedroom per day".
  - "rules": regulatory or procedural rules, named where the document names them, e.g. "100 percent reserve area required at permitting".
  - "formulas": any formula, ratio or sizing calculation, written out including its variables and units.
  - "procedures": ordered steps for a task, in the document's own order.
  - "symptom_causes": symptom-to-cause patterns, written as "symptom → likely cause", e.g. "effluent surfacing over the field → saturated or failed absorption area".
  - "key_patterns": the "one pattern to remember" statements — the single generalisation that makes the module's material hang together.

Also return "document_title": a short version of the document's own title.

Subject area: ${course.subject || course.name}. Use the document's own terminology and units exactly as written.`,
      file_urls: [fileUrl],
      response_json_schema: OUTLINE_SCHEMA,
    });

    const rawModules = Array.isArray(outline?.modules) ? outline.modules : [];
    const modules = rawModules
      .map((m) => {
        const ex = m?.extraction || {};
        return {
          title: typeof m?.title === 'string' && m.title.trim() ? m.title.trim().slice(0, 180) : '',
          summary: typeof m?.summary === 'string' ? m.summary.trim().slice(0, 900) : '',
          source_text:
            typeof m?.source_text === 'string' ? m.source_text.trim().slice(0, MAX_MODULE_SOURCE_CHARS) : '',
          extraction: {
            key_facts: cleanList(ex.key_facts),
            numbers: cleanList(ex.numbers),
            rules: cleanList(ex.rules),
            formulas: cleanList(ex.formulas),
            procedures: cleanList(ex.procedures),
            symptom_causes: cleanList(ex.symptom_causes),
            key_patterns: cleanList(ex.key_patterns),
          },
        };
      })
      .filter((m) => m.title && m.source_text)
      .slice(0, MAX_MODULES);

    if (!modules.length) {
      return Response.json(
        {
          error:
            'No readable lesson structure was found in that document. Try a text-based PDF rather than a scan.',
        },
        { status: 422 }
      );
    }

    const resolvedTitle =
      blockTitle ||
      (typeof outline?.document_title === 'string' && outline.document_title.trim()) ||
      fileName.replace(/\.pdf$/i, '');

    const block = await base44.entities.Block.create({
      course_id: courseId,
      course_name: course.name,
      title: resolvedTitle.slice(0, 180),
      source_file_name: fileName,
      source_file_uri: fileUri,
      status: 'ready',
      status_message: `${modules.length} modules found`,
      module_count: modules.length,
      card_count: 0,
      supplemental_count: 0,
      flagged_count: 0,
    });

    const created = await base44.entities.Module.bulkCreate(
      modules.map((m, i) => ({
        course_id: courseId,
        course_name: course.name,
        block_id: block.id,
        block_title: block.title,
        title: m.title,
        summary: m.summary,
        source_text: m.source_text,
        extraction: m.extraction,
        identified_gaps: [],
        position: i,
        card_count: 0,
        supplemental_count: 0,
        connecting_count: 0,
        generation_status: 'pending',
      }))
    );

    return Response.json({
      block_id: block.id,
      block_title: block.title,
      module_count: created.length,
      modules: created.map((m) => ({ id: m.id, title: m.title, position: m.position })),
    });
  } catch (error) {
    return Response.json({ error: error.message || 'Parsing failed.' }, { status: 500 });
  }
}