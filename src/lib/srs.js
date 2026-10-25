// Spaced repetition: a card stays in the session rotation, coming back at random spots, until it
// is answered correctly three times in a row. Only then does it graduate onto hours-then-days
// spacing (a 4-hour first step, then a day, three days, then ease-driven expansion).
export const SRS = {
  MASTERY_STREAK: 3, // consecutive correct answers that take a card out of the session rotation
  FIRST_STEP_DAYS: 4 / 24, // first gap once it graduates: a same-day consolidation step (4 hours)
  SECOND_STEP_DAYS: 1, // then a day,
  THIRD_STEP_DAYS: 3, // then three days — after that the interval expands on the card's ease
  MAX_INTERVAL_DAYS: 365,
  EASE_START: 2.5,
  EASE_MIN: 1.3,
  EASE_MAX: 2.8,
};

export const GRADES = [
  { value: 'again', label: 'Again', hint: 'Missed it' },
  { value: 'hard', label: 'Hard', hint: 'Barely' },
  { value: 'good', label: 'Good', hint: 'Got it' },
  { value: 'easy', label: 'Easy', hint: 'Instant' },
];

const clampEase = (value) => Math.min(SRS.EASE_MAX, Math.max(SRS.EASE_MIN, value));

// One review step. While a card is short of three correct in a row it stays in the session
// rotation (interval 0, so it is always due and keeps coming back); the third correct answer
// graduates it onto hours-then-days spacing.
export function nextState(prev, grade) {
  const p = prev || {};
  const baseEase = Number.isFinite(p.ease) ? p.ease : SRS.EASE_START;
  const prevInterval = Number(p.interval_days) || 0;
  const prevStreak = Number(p.streak) || 0;

  // Missed: the run of correct answers starts over, so the card rejoins the rotation.
  if (grade === 'again') {
    return { ease: clampEase(baseEase - 0.2), streak: 0, interval: 0, graduated: false };
  }

  const ease = clampEase(baseEase + (grade === 'hard' ? -0.15 : grade === 'easy' ? 0.15 : 0));
  const streak = prevStreak + 1;

  if (streak < SRS.MASTERY_STREAK) {
    return { ease, streak, interval: 0, graduated: false };
  }

  // Earned it: a short same-day gap first, then a day, three days, then ease-driven expansion.
  if (streak === SRS.MASTERY_STREAK) {
    return { ease, streak, interval: grade === 'easy' ? SRS.SECOND_STEP_DAYS : SRS.FIRST_STEP_DAYS, graduated: true };
  }
  if (streak === SRS.MASTERY_STREAK + 1) {
    return { ease, streak, interval: SRS.SECOND_STEP_DAYS, graduated: true };
  }
  if (streak === SRS.MASTERY_STREAK + 2) {
    return { ease, streak, interval: SRS.THIRD_STEP_DAYS, graduated: true };
  }

  const base = prevInterval > 0 ? prevInterval : SRS.THIRD_STEP_DAYS;
  let next = base * ease;
  if (grade === 'hard') next *= 0.7;
  if (grade === 'easy') next *= 1.25;
  return { ease, streak, interval: Math.min(Math.max(next, 1), SRS.MAX_INTERVAL_DAYS), graduated: true };
}

export function applyReview(prev, grade) {
  const p = prev || {};
  const { ease, streak, interval } = nextState(p, grade);
  const correct = grade !== 'again';
  const reviews = (p.total_reviews || 0) + 1;
  const totalCorrect = (p.correct_reviews || 0) + (correct ? 1 : 0);

  return {
    ease,
    streak,
    interval_days: interval,
    due_date: new Date(Date.now() + interval * 86400000).toISOString(),
    last_reviewed: new Date().toISOString(),
    last_grade: grade,
    last_result: correct ? 'correct' : 'incorrect',
    total_reviews: reviews,
    correct_reviews: totalCorrect,
    lapses: (p.lapses || 0) + (correct ? 0 : 1),
    accuracy: Math.round((totalCorrect / reviews) * 100),
    status: streak >= SRS.MASTERY_STREAK ? 'mastered' : streak > 0 ? 'learning' : 'review',
  };
}

// What each button leads to, shown on the review buttons: a card still short of three in a row
// stays in the session rotation, so it reads "soon" rather than a day count.
export function previewLabels(prev) {
  const out = {};
  GRADES.forEach((g) => {
    const next = nextState(prev, g.value);
    out[g.value] = next.graduated ? formatIntervalShort(next.interval) : 'soon';
  });
  return out;
}

// Maps the evaluator's verdict onto the button to highlight.
export function suggestGrade({ correct, score, graded }) {
  if (!correct) return 'again';
  if (graded === 'evaluator') {
    if (score >= 95) return 'easy';
    if (score >= 85) return 'good';
    return 'hard';
  }
  return 'good';
}

export function isMastered(progress) {
  return (progress?.streak || 0) >= SRS.MASTERY_STREAK;
}

export function isDue(progress, now = Date.now()) {
  if (!progress) return true;
  if (!progress.due_date) return true;
  return new Date(progress.due_date).getTime() <= now;
}

// Card-level mastery: streak progress toward the 3-in-a-row mark, blended with accuracy.
export function cardMastery(progress) {
  if (!progress) return 0;
  const streakScore = Math.min((progress.streak || 0) / SRS.MASTERY_STREAK, 1) * 70;
  const accuracyScore = ((progress.accuracy ?? 0) / 100) * 30;
  return Math.round(streakScore + accuracyScore);
}

export function formatInterval(days) {
  if (!days || days <= 0) return 'this session';
  if (days < 1) {
    const hours = Math.max(1, Math.round(days * 24));
    return hours === 1 ? '1 hour' : `${hours} hours`;
  }
  if (days < 30) {
    const rounded = Math.max(1, Math.round(days));
    return rounded === 1 ? '1 day' : `${rounded} days`;
  }
  const months = Math.round(days / 30);
  return months === 1 ? '1 month' : `${months} months`;
}

export function formatIntervalShort(days) {
  if (!days || days <= 0) return 'soon';
  if (days < 1) return `${Math.max(1, Math.round(days * 24))}h`;
  if (days < 30) return `${Math.max(1, Math.round(days))}d`;
  const months = Math.round(days / 30);
  return months <= 1 ? '1mo' : `${months}mo`;
}