import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const MAX_MODULE_SOURCE_CHARS = 3800;
const MAX_MODULES = 24;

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
        },
        required: ['title', 'summary', 'source_text'],
      },
    },
  },
  required: ['modules'],
};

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
      prompt: `You are building a drilling deck from a technical course document.

Read the attached document and split it into its natural lesson modules — one module per clearly separated lesson, unit, section or procedure block. Do not invent sections that are not in the document.

For each module return:
- "title": the module's own heading, cleaned up and kept short.
- "summary": two sentences naming the concepts, rules, numbers, procedures or patterns the module actually teaches.
- "source_text": the most card-worthy raw text from that module, copied verbatim (do not paraphrase, do not summarise), covering its key rules, figures, steps and definitions. Up to ${MAX_MODULE_SOURCE_CHARS} characters. This text is the only thing later card generation and verification will see, so it must carry the module's real substance.

Return at most ${MAX_MODULES} modules, in document order. Use the document's own terminology and units exactly as written.

Also return "document_title": a short version of the document's own title.

Subject area: ${course.subject || course.name}.`,
      file_urls: [fileUrl],
      response_json_schema: OUTLINE_SCHEMA,
    });

    const rawModules = Array.isArray(outline?.modules) ? outline.modules : [];
    const modules = rawModules
      .map((m) => ({
        title: typeof m?.title === 'string' && m.title.trim() ? m.title.trim().slice(0, 180) : '',
        summary: typeof m?.summary === 'string' ? m.summary.trim().slice(0, 900) : '',
        source_text: typeof m?.source_text === 'string' ? m.source_text.trim().slice(0, MAX_MODULE_SOURCE_CHARS) : '',
      }))
      .filter((m) => m.title && m.source_text)
      .slice(0, MAX_MODULES);

    if (!modules.length) {
      return Response.json(
        { error: 'No readable lesson structure was found in that document. Try a text-based PDF rather than a scan.' },
        { status: 422 }
      );
    }

    const resolvedTitle =
      blockTitle || (typeof outline?.document_title === 'string' && outline.document_title.trim()) || fileName.replace(/\.pdf$/i, '');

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
        position: i,
        card_count: 0,
        supplemental_count: 0,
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