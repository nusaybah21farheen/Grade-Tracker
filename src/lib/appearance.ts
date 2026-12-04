import type { Course } from './grade-calculations';

export const COURSE_COLORS = ['#3b6df0', '#14a37f', '#e08a1e', '#d9477a', '#8b5cf6', '#0ea5c6', '#c9a014', '#e5584b'];

export function colorIndex(course: Course, all: Course[]) {
  const i = course.color ?? all.findIndex(c => c.id === course.id);
  return (i < 0 ? 0 : i) % COURSE_COLORS.length;
}
export const courseColor = (course: Course | undefined, all: Course[]) => (course ? COURSE_COLORS[colorIndex(course, all)] : 'var(--faint)');

/** First colour not already used in the list, so neighbouring subjects look different. */
export function nextColorIndex(existing: Course[]) {
  const used = new Set(existing.map((c, i) => c.color ?? i % COURSE_COLORS.length));
  for (let i = 0; i < COURSE_COLORS.length; i += 1) if (!used.has(i)) return i;
  return existing.length % COURSE_COLORS.length;
}

export const ACCENTS = [
  { id: 'ocean', name: 'Ocean', swatch: '#3b6df0' },
  { id: 'mint', name: 'Mint', swatch: '#0f9d7a' },
  { id: 'violet', name: 'Violet', swatch: '#7a5af0' },
  { id: 'rose', name: 'Rose', swatch: '#d9477a' },
  { id: 'graphite', name: 'Graphite', swatch: '#3f4a63' },
] as const;

export type Appearance = { accent: string; mode: 'auto' | 'light' | 'dark' };
const KEY = 'grade-tracker-appearance';
const DEFAULT: Appearance = { accent: 'ocean', mode: 'auto' };

export function loadAppearance(): Appearance {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    const accent = ACCENTS.some(a => a.id === raw.accent) ? raw.accent : DEFAULT.accent;
    const mode = raw.mode === 'light' || raw.mode === 'dark' ? raw.mode : 'auto';
    return { accent, mode };
  } catch {
    return DEFAULT;
  }
}

export function applyAppearance(a: Appearance) {
  const dark = a.mode === 'dark' || (a.mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.dataset.accent = a.accent;
  root.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1020' : '#edf1f8');
  try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* appearance just won't persist */ }
}
