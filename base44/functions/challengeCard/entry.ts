import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const MAX_SOURCE_CHARS = 6000;
const MAX_BLOCK_SOURCE_CHARS = 900;

const RULING_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string' },
    ruling: { type: 'string' },
    correction: {
      type: 'object',
      properties: {
        prompt: { type: 'string' },
        answer: { type: 'string' },
        correct_choices: { type: 'array', items: { type: 'string' } },
        accepted_answers: { type: 'array', items: { type: 'string' } },
        explanation: { type: 'string' },
      },
    },
    note: { type: 'string' },
  },
  required: ['verdict', 'ruling'],
};

// filter/list calls that pass an options object return a page, not an array.
const asItems = (result) => (Array.isArray(result) ? result : result?.items || []);

const normaliseVerdict = (raw) => {
  const value = String(raw || '').toLowerCase();
  if (value.includes('wrong')) return 'card_is_wrong';
  if (value.includes('right')) return 'card_is_right';
  return 'cannot_tell';
};

const clean = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const cardId = typeof body.card_id === 'string' ? body.card_id.trim() : '';
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 1200) : '';
    if (!cardId) return Response.json({ error: 'A card is required.' }, { status: 400 });

    const card = await base44.entities.Card.get(cardId).catch(() => null);
    if (!card) return Response.json({ error: 'Card not found.' }, { status: 404 });

    // A card is judged only against what it was built from: its own cited source when it
    // has one, otherwise the module text behind it (every linked module for a cross-module
    // card, so a real link is not mistaken for an invention).
    let sourceText = '';
    let sourceLabel = '';

    if (card.source_type === 'supplemental' && card.source_text) {
      sourceText = card.source_text.slice(0, MAX_SOURCE_CHARS);
      sourceLabel = card.source_citation || card.source_url || 'the cited source';
    } else if (card.scope === 'cross_module' && card.block_id) {
      const modules = asItems(await base44.entities.Module.filter({ block_id: card.block_id }, { limit: 20 }));
      sourceText = modules
        .filter((m) => m.source_text)
        .map((m) => `— ${m.title} —\n${m.source_text.slice(0, MAX_BLOCK_SOURCE_CHARS)}`)
        .join('\n\n')
        .slice(0, MAX_SOURCE_CHARS);
      sourceLabel = `the block's modules (${modules.map((m) => m.title).join(', ')})`;
    } else if (card.module_id) {
      const module = await base44.entities.Module.get(card.module_id).catch(() => null);
      sourceText = String(module?.source_text || '').slice(0, MAX_SOURCE_CHARS);
      sourceLabel = module?.title || 'the source document';
    }

    if (!sourceText) {
      return Response.json(
        { error: 'This card has no source text stored to check it against.' },
        { status: 422 }
      );
    }

    const cardLines = [`question: ${card.prompt}`];
    if (card.type === 'multiple_choice') {
      cardLines.push(`options: ${(card.choices || []).join(' | ')}`);
      cardLines.push(
        card.variant === 'multi_select'
          ? `claimed correct options: ${(card.correct_choices || []).join(' | ')}`
          : `claimed correct option: ${card.answer || ''}`
      );
    } else {
      cardLines.push(`claimed answer: ${card.answer || ''}`);
      if (card.accepted_answers?.length) cardLines.push(`also accepted: ${card.accepted_answers.join(' | ')}`);
    }
    if (card.explanation) cardLines.push(`the card's own explanation: ${card.explanation}`);

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: `A learner is drilling an auto-generated flashcard built from their own course material and is challenging it. The source below is the authority here, not your general knowledge.

THE CARD (${card.type})
${cardLines.join('\n')}

THE LEARNER'S CHALLENGE
"""
${reason || 'They did not say what is wrong. Check the whole card for errors against the source.'}
"""

SOURCE for ${sourceLabel}
"""
${sourceText}
"""

Decide "verdict":
- "card_is_wrong" when the source contradicts the card, when the card states a figure, term, rule or step the source does not support at all, or when the card is off the subject.
- "card_is_right" when the source supports the card and the learner's objection does not hold. The wording does not have to match the source. If the learner's own claim is the mistaken part, say so plainly.
- "cannot_tell" when this source simply does not settle the question either way. Never fill that gap with outside knowledge.

"ruling": 1-3 short sentences addressed to the learner, quoting the words from the source that decide it so they can check you. When the source is silent, say so.
"correction": only when "card_is_wrong" — the card rewritten so the source fully supports it: "prompt" (the question), "answer" (the fact itself, short), "explanation" (one sentence naming where the source says it, starting with "Source:"). If the card has options, keep those options, put the correct one(s) in "correct_choices" exactly as they are written in the options, and leave "prompt" and "answer" as the existing question and option. If the card is fill-in-the-blank, "accepted_answers" holds the words for each blank in the order the blanks appear, copied word for word from the source, spelled out in full; keep exactly one ___ per blank so the marker count matches the number of entries, and separate other wordings a learner would accept with a pipe character. Leave every field empty when you cannot repair the card from the source alone.
"note": one short line naming the unsupported claim, for the card's flag record.`,
      response_json_schema: RULING_SCHEMA,
    });

    const verdict = normaliseVerdict(result?.verdict);
    const raw = result?.correction || {};
    const correction = {
      prompt: clean(raw.prompt, 600),
      answer: clean(raw.answer, 600),
      explanation: clean(raw.explanation, 800),
      correct_choices: Array.isArray(raw.correct_choices)
        ? raw.correct_choices.filter((c) => typeof c === 'string' && c.trim()).map((c) => c.trim()).slice(0, 6)
        : [],
      accepted_answers: Array.isArray(raw.accepted_answers)
        ? raw.accepted_answers.filter((a) => typeof a === 'string' && a.trim()).map((a) => a.trim()).slice(0, 8)
        : [],
    };
    const repairable = Boolean(
      correction.prompt ||
        correction.answer ||
        correction.correct_choices.length ||
        correction.accepted_answers.length
    );

    return Response.json({
      verdict,
      ruling: clean(result?.ruling, 900) || 'The source did not settle it.',
      note: verdict === 'card_is_wrong' ? clean(result?.note, 300) : '',
      source_label: sourceLabel,
      correction: verdict === 'card_is_wrong' && repairable ? correction : null,
    });
  } catch (error) {
    return Response.json({ error: error.message || 'The challenge could not be checked.' }, { status: 500 });
  }
}