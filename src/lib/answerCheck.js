// Client-side answer checking for objective card types (mirrors the server's loose matcher).
export function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitBlanks(prompt) {
  return String(prompt || '').split(/_{3,}/);
}

export function blankCount(prompt) {
  return Math.max(splitBlanks(prompt).length - 1, 1);
}

export function blankAlternatives(card) {
  const raw = Array.isArray(card?.accepted_answers) ? card.accepted_answers : [];
  return raw.map((entry) =>
    String(entry || '')
      .split('|')
      .map((part) => normalizeText(part))
      .filter(Boolean)
  );
}

// 'single' | 'multi_select' | 'cloze' | 'written'
export function cardKind(card) {
  if (!card) return 'written';
  if (card.type === 'cloze') return 'cloze';
  if (card.type === 'connecting') return card.variant || 'free_response';
  if (card.type === 'multiple_choice') return card.variant === 'multi_select' ? 'multi_select' : 'single';
  return 'written';
}

export function gradeObjective(card, { selected = [], blanks = [] } = {}) {
  const kind = cardKind(card);

  if (kind === 'single') {
    const correct = normalizeText(selected[0]) === normalizeText(card.answer);
    return {
      correct,
      score: correct ? 100 : 0,
      graded: 'objective',
      feedback: correct
        ? card.explanation || 'Correct.'
        : `Correct answer: ${card.answer || 'see the model answer'}`,
      model_answer: card.answer || '',
    };
  }

  if (kind === 'multi_select') {
    const expected = (card.correct_choices || []).map(normalizeText).filter(Boolean).sort();
    const given = selected.map(normalizeText).filter(Boolean).sort();
    const correct =
      expected.length > 0 && expected.length === given.length && expected.every((v, i) => v === given[i]);
    return {
      correct,
      score: correct ? 100 : 0,
      graded: 'objective',
      feedback: correct
        ? card.explanation || 'Correct.'
        : `The correct set was: ${(card.correct_choices || []).join(', ')}`,
      model_answer: (card.correct_choices || []).join(', ') || card.answer || '',
    };
  }

  const expected = blankAlternatives(card);
  const count = blankCount(card.prompt);
  const missed = [];
  for (let i = 0; i < count; i += 1) {
    const given = normalizeText(blanks[i]);
    const alts = expected[i] || [];
    if (!given || (alts.length && !alts.includes(given))) missed.push(i + 1);
  }
  const correct = missed.length === 0;
  return {
    correct,
    score: correct ? 100 : Math.max(0, Math.round(((count - missed.length) / count) * 100)),
    graded: 'objective',
    feedback: correct
      ? card.explanation || 'Correct.'
      : `Blank${missed.length > 1 ? 's' : ''} ${missed.join(', ')} off. Expected: ${
          expected.map((a) => a.join(' / ')).join(' · ') || card.answer || ''
        }`,
    model_answer: card.answer || expected.map((a) => a[0]).join(' · '),
  };
}

export const WRITTEN_KINDS = ['written', 'free_response'];

export function isWrittenCard(card) {
  const kind = cardKind(card);
  return kind === 'written' || kind === 'free_response';
}