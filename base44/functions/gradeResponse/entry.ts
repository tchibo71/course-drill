import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { isTextCorrect } from '../../shared/cardShape.ts';

const WRITTEN_TYPES = ['free_response', 'essay'];

const GRADE_SCHEMA = {
  type: 'object',
  properties: {
    score: { type: 'number' },
    correctness: { type: 'number' },
    terminology: { type: 'number' },
    reasoning: { type: 'number' },
    application: { type: 'number' },
    verdict: { type: 'string' },
    feedback: { type: 'string' },
    missed_terms: { type: 'array', items: { type: 'string' } },
    model_answer: { type: 'string' },
    mechanism_weak: { type: 'boolean' },
    mechanism_note: { type: 'string' },
  },
  required: ['score', 'correctness', 'terminology', 'reasoning', 'application', 'feedback'],
};

const clamp = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
};

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const cardId = typeof body.card_id === 'string' ? body.card_id.trim() : '';
    const userAnswer = typeof body.user_answer === 'string' ? body.user_answer.trim().slice(0, 4000) : '';
    const twoLayer = body.two_layer === true;
    const mechanism = typeof body.mechanism === 'string' ? body.mechanism.trim().slice(0, 2000) : '';
    if (!cardId) return Response.json({ error: 'A card is required.' }, { status: 400 });
    if (!userAnswer) return Response.json({ error: 'An answer is required.' }, { status: 400 });

    const card = await base44.entities.Card.get(cardId).catch(() => null);
    if (!card) return Response.json({ error: 'Card not found.' }, { status: 404 });

    const isWritten = WRITTEN_TYPES.includes(card.type) || card.type === 'connecting';

    // Objective cards never need a model call — compare against the stored answers.
    if (!isWritten && card.variant !== 'free_response' && card.variant !== 'cloze') {
      const candidates =
        card.variant === 'multi_select' ? card.correct_choices : [card.answer, ...(card.accepted_answers || [])];
      const correct = isTextCorrect(userAnswer, candidates);
      return Response.json({
        score: correct ? 100 : 0,
        scores: { correctness: correct ? 100 : 0, terminology: correct ? 100 : 0, reasoning: 0, application: 0 },
        correct,
        graded: 'objective',
        feedback: correct
          ? card.explanation || 'Correct.'
          : `Not quite. Correct answer: ${(card.correct_choices && card.correct_choices.length
              ? card.correct_choices.join(', ')
              : card.answer) || 'see the model answer'}`,
        missed_terms: [],
        model_answer: card.answer || '',
      });
    }

    const isEssay = card.type === 'essay';
    const threshold = isEssay ? 70 : 80;
    // A short-answer card asks for the fact, so correctness carries the mark. An essay asks for
    // the reasoning as well, and there the whole rubric weighs in.
    const weights = isEssay
      ? { correctness: 0.4, terminology: 0.2, reasoning: 0.2, application: 0.2 }
      : { correctness: 0.6, terminology: 0.2, reasoning: 0.1, application: 0.1 };
    const weightLine = Object.entries(weights)
      .map(([key, value]) => `${key} ${Math.round(value * 100)}%`)
      .join(', ');

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: `You are grading a learner's written answer for a technical course drilling app. Be exact and fair. Reward substance and correct reasoning; do not reward confident but empty writing.

COURSE: ${card.course_name || ''}
MODULE: ${card.module_title || ''}
CARD TYPE: ${card.type}${card.variant && card.variant !== 'standard' ? ` (${card.variant})` : ''}

QUESTION:
${card.prompt}

REFERENCE ANSWER (the standard the material supports):
${card.answer || '(none supplied — judge against the source text below)'}

REQUIRED TERMINOLOGY: ${(card.key_terms || []).join(', ') || '(none listed)'}

SOURCE EXCERPT:
"""
${(card.source_text || '').slice(0, 1800)}
"""

LEARNER ANSWER:
"""
${userAnswer}
"""

Score four things from 0 to 100:
- correctness: is the answer factually right and complete for what was asked?
- terminology: are the required technical terms used correctly and precisely?
- reasoning: does the answer explain why, or show the mechanism/causal chain, rather than just asserting?
- application: does it connect the concept to real field practice, or apply it correctly to a concrete situation?

Then "score" is the overall mark, weighted ${weightLine}. Be strict: a vague or partially wrong answer should land in the 40s to 60s, not the 80s.${
        isEssay ? '' : ' A short answer that names the right fact counts as correct, even when it adds no further explanation.'
      }${
        twoLayer
          ? `

TWO-LAYER MECHANISM LAYER — judge this on its own. It must NOT change "score", "correctness", "terminology", "reasoning" or "application", which are decided from the learner answer above only:
"""
${mechanism || '(left empty)'}
"""
"mechanism_weak": true when this layer does not explain the physical process, causal chain or failure mode in plain language — it is empty, very short, or mostly a list of technical terms with no account of what happens and why. False when it does explain it, even loosely or in everyday wording.
"mechanism_note": one short sentence telling the learner what the mechanism layer lacked. Empty when "mechanism_weak" is false.`
          : ''
      }

"verdict": one short line.
"feedback": 2-4 sentences for the learner. Name exactly what was missed or misstated. If the answer is good, say precisely which part was strong. Never pad with praise.
"missed_terms": the required terms the learner left out or used wrongly (empty array if none).
"model_answer": a tight answer at the level expected, 1-3 sentences.`,
      response_json_schema: GRADE_SCHEMA,
    });

    const scores = {
      correctness: clamp(result?.correctness),
      terminology: clamp(result?.terminology),
      reasoning: clamp(result?.reasoning),
      application: clamp(result?.application),
    };
    const weighted = Math.round(
      scores.correctness * weights.correctness +
        scores.terminology * weights.terminology +
        scores.reasoning * weights.reasoning +
        scores.application * weights.application
    );
    const score = Number.isFinite(Number(result?.score)) ? clamp(result.score) : weighted;

    // Light backup check: an empty or near-empty mechanism layer is weak regardless of the model.
    const mechanismWords = mechanism ? mechanism.split(/\s+/).filter(Boolean).length : 0;
    const tooShort = twoLayer && mechanismWords < 8;
    const mechanismWeak = twoLayer && (tooShort || Boolean(result?.mechanism_weak));

    return Response.json({
      score,
      scores,
      correct: score >= threshold,
      two_layer: twoLayer,
      mechanism_weak: mechanismWeak,
      mechanism_note: mechanismWeak
        ? tooShort
          ? 'The mechanism layer was too short to show what actually happens.'
          : String(result?.mechanism_note || '').slice(0, 300)
        : '',
      graded: 'evaluator',
      threshold,
      verdict: result?.verdict || '',
      feedback: result?.feedback || '',
      missed_terms: Array.isArray(result?.missed_terms) ? result.missed_terms.slice(0, 8) : [],
      model_answer: result?.model_answer || card.answer || '',
    });
  } catch (error) {
    return Response.json({ error: error.message || 'Grading failed.' }, { status: 500 });
  }
}