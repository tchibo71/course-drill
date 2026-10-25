// Spaced repetition. Three consecutive correct answers push the interval up sharply.
export const SRS = {
  MASTERY_STREAK: 3, // consecutive correct answers that define "mastered"
  JUMP_MULTIPLIER: 3.2, // the significant interval jump at 3-in-a-row (and beyond)
  MAX_INTERVAL_DAYS: 240,
  LAPSE_INTERVAL_DAYS: 1,
};

const STEPS = [1, 2]; // intervals for streaks 1 and 2; streak >= 3 jumps

export function nextInterval(prevInterval, streak) {
  if (streak <= 0) return SRS.LAPSE_INTERVAL_DAYS;
  if (streak - 1 < STEPS.length) return STEPS[streak - 1];
  const base = prevInterval > 0 ? prevInterval : STEPS[STEPS.length - 1];
  return Math.min(Math.round(base * SRS.JUMP_MULTIPLIER), SRS.MAX_INTERVAL_DAYS);
}

export function applyAnswer(progress, correct) {
  const prev = progress || {};
  const prevInterval = prev.interval_days || 0;
  const streak = correct ? (prev.streak || 0) + 1 : 0;
  const interval = nextInterval(prevInterval, streak);
  const due = new Date(Date.now() + interval * 86400000);
  const reviews = (prev.total_reviews || 0) + 1;
  const totalCorrect = (prev.correct_reviews || 0) + (correct ? 1 : 0);

  return {
    streak,
    interval_days: interval,
    due_date: due.toISOString(),
    last_reviewed: new Date().toISOString(),
    last_result: correct ? 'correct' : 'incorrect',
    total_reviews: reviews,
    correct_reviews: totalCorrect,
    lapses: (prev.lapses || 0) + (correct ? 0 : 1),
    accuracy: Math.round((totalCorrect / reviews) * 100),
    status: streak >= SRS.MASTERY_STREAK ? 'mastered' : streak > 0 ? 'learning' : 'review',
  };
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