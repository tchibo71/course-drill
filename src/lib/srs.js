// Spaced repetition: SM-2 style scheduling with an extra interval jump at three correct in a row.
export const SRS = {
  MASTERY_STREAK: 3, // consecutive correct answers that define "mastered"
  JUMP_MULTIPLIER: 2.2, // the substantial interval increase the moment the streak reaches 3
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

// Pure SM-2 step: previous schedule + grade → next ease, streak and interval.
export function nextState(prev, grade) {
  const p = prev || {};
  const baseEase = Number.isFinite(p.ease) ? p.ease : SRS.EASE_START;
  const prevInterval = Number(p.interval_days) || 0;
  const prevStreak = Number(p.streak) || 0;

  if (grade === 'again') {
    return { ease: clampEase(baseEase - 0.2), streak: 0, interval: 1 };
  }

  const ease = clampEase(baseEase + (grade === 'hard' ? -0.15 : grade === 'easy' ? 0.15 : 0));
  const streak = prevStreak + 1;

  let interval;
  if (streak === 1) {
    interval = grade === 'easy' ? 3 : 1;
  } else if (streak === 2) {
    interval = grade === 'hard' ? 3 : grade === 'easy' ? 10 : 6;
  } else {
    const base = prevInterval > 0 ? prevInterval : 6;
    let next = base * ease;
    if (grade === 'hard') next *= 0.6;
    if (grade === 'easy') next *= 1.25;
    if (streak === SRS.MASTERY_STREAK) next *= SRS.JUMP_MULTIPLIER;
    interval = Math.max(1, Math.round(next));
  }

  return { ease, streak, interval: Math.min(interval, SRS.MAX_INTERVAL_DAYS) };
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

// Interval each button would schedule, shown on the review buttons.
export function previewIntervals(prev) {
  const out = {};
  GRADES.forEach((g) => {
    out[g.value] = nextState(prev, g.value).interval;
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
  if (!days || days <= 0) return 'new';
  if (days === 1) return '1 day';
  if (days < 30) return `${days} days`;
  const months = Math.round(days / 30);
  return months === 1 ? '1 month' : `${months} months`;
}

export function formatIntervalShort(days) {
  if (!days || days <= 0) return '—';
  if (days < 30) return `${days}d`;
  const months = Math.round(days / 30);
  return months <= 1 ? '1mo' : `${months}mo`;
}