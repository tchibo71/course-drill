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

// One word, tolerant of the plural a learner may type: flywheel / flywheels.
function tokenForms(token) {
  return new Set([token, token.replace(/ies$/, 'y'), token.replace(/es$/, ''), token.replace(/s$/, '')]);
}

function tokensMatch(a, b) {
  const forms = tokenForms(a);
  for (const form of tokenForms(b)) {
    if (forms.has(form)) return true;
  }
  return false;
}

// The same words in any order, either one pluralised: 'rotating flywheel' counts as 'rotating flywheels'.
function sameAnswer(given, expected) {
  if (!given || !expected) return false;
  if (given === expected) return true;
  const left = given.split(' ');
  const right = expected.split(' ');
  if (left.length !== right.length) return false;
  const taken = new Array(right.length).fill(false);
  const place = (i) => {
    if (i === left.length) return true;
    for (let j = 0; j < right.length; j += 1) {
      if (taken[j] || !tokensMatch(left[i], right[j])) continue;
      taken[j] = true;
      if (place(i + 1)) return true;
      taken[j] = false;
    }
    return false;
  };
  return place(0);
}

// Each blank is judged on its own merit, wherever the learner typed it: a term that
// belongs in blank 3 still counts when it was entered in blank 2.
function matchBlanks(values, expected) {
  const owner = new Array(expected.length).fill(-1); // blank -> index of the value filling it
  const fill = (valueIndex, seen) => {
    const value = values[valueIndex];
    for (let slot = 0; slot < expected.length; slot += 1) {
      const alts = expected[slot];
      if (seen[slot] || !alts.length || !value || !alts.some((a) => sameAnswer(value, a))) continue;
      seen[slot] = true;
      if (owner[slot] === -1 || fill(owner[slot], seen)) {
        owner[slot] = valueIndex;
        return true;
      }
    }
    return false;
  };
  values.forEach((value, i) => {
    if (value) fill(i, new Array(expected.length).fill(false));
  });

  // A blank the card recorded no answer for only needs something written in it.
  const used = new Set(owner.filter((v) => v !== -1));
  expected.forEach((alts, slot) => {
    if (alts.length || owner[slot] !== -1) return;
    const spare = values.findIndex((value, i) => value && !used.has(i));
    if (spare >= 0) {
      used.add(spare);
      owner[slot] = spare;
    }
  });
  return owner.map((v) => v !== -1);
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

  const alternatives = blankAlternatives(card);
  const count = blankCount(card.prompt);
  const expected = Array.from({ length: count }, (_, i) => alternatives[i] || []);
  const filled = matchBlanks(
    Array.from({ length: count }, (_, i) => normalizeText(blanks[i])),
    expected
  );
  const missing = expected.filter((_, i) => !filled[i]);
  const right = count - missing.length;
  const correct = missing.length === 0;
  return {
    correct,
    score: correct ? 100 : Math.max(0, Math.round((right / count) * 100)),
    graded: 'objective',
    feedback: correct
      ? card.explanation || 'Correct.'
      : `${right} of ${count} blank${count === 1 ? '' : 's'} right — missing: ${
          missing.map((a) => a.join(' / ')).join(' · ') || card.answer || ''
        }`,
    model_answer: card.answer || expected.map((a) => a[0]).join(' · '),
  };
}

export const WRITTEN_KINDS = ['written', 'free_response'];

export function isWrittenCard(card) {
  const kind = cardKind(card);
  return kind === 'written' || kind === 'free_response';
}