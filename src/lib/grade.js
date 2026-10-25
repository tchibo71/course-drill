// Display-only mastery grade scale. Free drilling never locks content on these bands.
export const GRADE_BANDS = [
  { grade: 'A', min: 93, tone: 'text-emerald-300', ring: 'border-emerald-300/30 bg-emerald-300/10' },
  { grade: 'B', min: 85, tone: 'text-lime-300', ring: 'border-lime-300/30 bg-lime-300/10' },
  { grade: 'C', min: 77, tone: 'text-amber-300', ring: 'border-amber-300/30 bg-amber-300/10' },
  { grade: 'D', min: 70, tone: 'text-orange-300', ring: 'border-orange-300/30 bg-orange-300/10' },
  { grade: 'F', min: 0, tone: 'text-rose-300', ring: 'border-rose-300/30 bg-rose-300/10' },
];

export function bandFor(percent) {
  const value = Number.isFinite(percent) ? percent : 0;
  return GRADE_BANDS.find((b) => value >= b.min) || GRADE_BANDS[GRADE_BANDS.length - 1];
}

export function gradeFor(percent) {
  return bandFor(percent).grade;
}

export function masteryPercent(mastered, total) {
  if (!total) return 0;
  return Math.round((mastered / total) * 100);
}