// Per-course accent palette. Literal class strings only (Tailwind purges dynamic names).
export const ACCENTS = {
  lime: { text: 'text-lime-300', bg: 'bg-lime-300', soft: 'bg-lime-300/10', border: 'border-lime-300/25' },
  teal: { text: 'text-teal-300', bg: 'bg-teal-300', soft: 'bg-teal-300/10', border: 'border-teal-300/25' },
  amber: { text: 'text-amber-300', bg: 'bg-amber-300', soft: 'bg-amber-300/10', border: 'border-amber-300/25' },
  violet: { text: 'text-violet-300', bg: 'bg-violet-300', soft: 'bg-violet-300/10', border: 'border-violet-300/25' },
  sky: { text: 'text-sky-300', bg: 'bg-sky-300', soft: 'bg-sky-300/10', border: 'border-sky-300/25' },
  rose: { text: 'text-rose-300', bg: 'bg-rose-300', soft: 'bg-rose-300/10', border: 'border-rose-300/25' },
  orange: { text: 'text-orange-300', bg: 'bg-orange-300', soft: 'bg-orange-300/10', border: 'border-orange-300/25' },
  emerald: { text: 'text-emerald-300', bg: 'bg-emerald-300', soft: 'bg-emerald-300/10', border: 'border-emerald-300/25' },
};

export const ACCENT_KEYS = Object.keys(ACCENTS);

export function accent(name) {
  return ACCENTS[name] || ACCENTS.lime;
}

// Deterministic accent for generated courses so nothing lands on a missing key.
export function accentForSeed(seed = '') {
  const sum = String(seed).split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  return ACCENT_KEYS[sum % ACCENT_KEYS.length];
}