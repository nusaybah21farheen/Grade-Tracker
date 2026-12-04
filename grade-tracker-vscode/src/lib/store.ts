import {
  DEFAULT_GRADE_POINTS, oldDefaultGradeScale, standardGradeScale,
  type CalendarEvent, type Course, type GradePoints, type GradeScaleEntry, type Item, type Task,
} from './grade-calculations';

export type Term = { id: string; name: string; isCurrent: boolean };
export type Store = {
  terms: Term[];
  courses: Course[];
  items: Item[];
  tasks: Task[];
  events: CalendarEvent[];
  gradePoints: GradePoints;
  lastBackup?: string; // ISO timestamp of the last exported backup
};

export const STORE_KEY = 'grade-tracker-v2';
export const OLD_STORE_KEY = 'grade-tracker-v1';
const CORRUPT_PREFIX = 'grade-tracker-damaged-';

export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function emptyStore(): Store {
  return { terms: [], courses: [], items: [], tasks: [], events: [], gradePoints: { ...DEFAULT_GRADE_POINTS } };
}

// ---------- helpers for reading untrusted JSON ----------
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback = '') => (typeof v === 'string' ? v : fallback);
const optStr = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v : undefined);
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const dateStr = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

function cleanScale(value: unknown): GradeScaleEntry[] {
  const scale = arr(value).flatMap(entry => {
    if (!isObj(entry)) return [];
    const letter = str(entry.letter).trim();
    const minimumPercent = num(entry.minimumPercent);
    if (!letter || minimumPercent === undefined || minimumPercent < 0 || minimumPercent > 100) return [];
    return [{ letter, minimumPercent }];
  });
  if (!scale.length) return standardGradeScale();
  const old = oldDefaultGradeScale();
  const isOld = scale.length === old.length && old.every(o => scale.some(s => s.letter === o.letter && s.minimumPercent === o.minimumPercent));
  return isOld ? standardGradeScale() : scale;
}

function cleanGradePoints(value: unknown): GradePoints {
  const src = isObj(value) ? value : {};
  const out: GradePoints = {};
  for (const [letter, fallback] of Object.entries(DEFAULT_GRADE_POINTS)) {
    const v = num(src[letter]);
    out[letter] = v !== undefined && v >= 0 && v <= 5 ? v : fallback;
  }
  return out;
}

function cleanTerms(value: unknown): Term[] {
  const terms = arr(value).flatMap(t => (isObj(t) && typeof t.id === 'string' ? [{ id: t.id, name: str(t.name, 'Semester'), isCurrent: t.isCurrent === true }] : []));
  if (terms.length && !terms.some(t => t.isCurrent)) terms[0].isCurrent = true;
  return terms;
}

function cleanEvents(value: unknown): CalendarEvent[] {
  return arr(value).flatMap(e => {
    if (!isObj(e) || typeof e.id !== 'string') return [];
    const date = dateStr(e.date);
    const time = typeof e.time === 'string' && /^\d{2}:\d{2}$/.test(e.time) ? e.time : '09:00';
    if (!date) return [];
    return [{ id: e.id, title: str(e.title, 'Event'), date, time, description: optStr(e.description) }];
  });
}

// ---------- v2 ----------
export function normalizeStore(raw: unknown): Store | null {
  if (!isObj(raw) || !Array.isArray(raw.terms) || !Array.isArray(raw.courses)) return null;
  const terms = cleanTerms(raw.terms);

  const courses: Course[] = arr(raw.courses).flatMap(c => {
    if (!isObj(c) || typeof c.id !== 'string' || typeof c.termId !== 'string') return [];
    const internalMax = num(c.internalMax);
    const gradeScale = cleanScale(c.gradeScale);
    const target = optStr(c.target);
    const letterOverride = optStr(c.letterOverride);
    const course: Course = {
      id: c.id,
      termId: c.termId,
      name: str(c.name, 'Course'),
      creditHours: num(c.creditHours) ?? 3,
      archived: c.archived === true,
      internalMax: internalMax !== undefined && internalMax > 0 && internalMax <= 100 ? internalMax : 60,
      mode: c.mode === 'totals' ? 'totals' : 'items',
      gradeScale,
      final: num(c.final),
      target: target && gradeScale.some(g => g.letter === target) ? target : undefined,
      internalTotal: num(c.internalTotal),
      letterOverride,
      color: typeof c.color === 'number' && Number.isInteger(c.color) && c.color >= 0 && c.color < 8 ? c.color : undefined,
    };
    return [course];
  });

  const courseIds = new Set(courses.map(c => c.id));
  const items: Item[] = arr(raw.items).flatMap(i => {
    if (!isObj(i) || typeof i.id !== 'string' || typeof i.courseId !== 'string' || !courseIds.has(i.courseId)) return [];
    const bonus = i.bonus === true;
    const outOf = num(i.outOf) ?? 0;
    if (!bonus && outOf <= 0) return [];
    const worth = num(i.worth);
    return [{
      id: i.id,
      courseId: i.courseId,
      name: str(i.name, 'Untitled'),
      earned: num(i.earned),
      outOf,
      worth: worth !== undefined && worth > 0 ? worth : undefined,
      counted: i.counted !== false,
      bonus,
      date: dateStr(i.date),
      note: optStr(i.note),
    }];
  });

  const tasks: Task[] = arr(raw.tasks).flatMap(t => {
    if (!isObj(t) || typeof t.id !== 'string') return [];
    const courseId = typeof t.courseId === 'string' && courseIds.has(t.courseId) ? t.courseId : undefined;
    return [{ id: t.id, title: str(t.title, 'Task'), courseId, due: dateStr(t.due), done: t.done === true, createdAt: num(t.createdAt) ?? Date.now() }];
  });

  return {
    terms, courses, items, tasks,
    events: cleanEvents(raw.events),
    gradePoints: cleanGradePoints(raw.gradePoints),
    lastBackup: optStr(raw.lastBackup),
  };
}

// ---------- v1 (the first version of this app) -> v2 ----------
const V1_SAMPLE_COURSES = new Set(['course-biology', 'course-lit']);

function migrateV1(raw: unknown): Store | null {
  if (!isObj(raw) || !Array.isArray(raw.terms) || !Array.isArray(raw.courses)) return null;
  const rawCourses = arr(raw.courses).filter(isObj);
  // v1 pre-filled demo courses; don't carry those over as if they were real.
  if (rawCourses.every(c => V1_SAMPLE_COURSES.has(String(c.id)))) return null;

  const rawAssignments = arr(raw.assignments).filter(isObj);
  const items: unknown[] = [];
  const courses = rawCourses.map(c => {
    const categories = arr(c.categories).filter(isObj);
    for (const cat of categories) {
      const inCat = rawAssignments.filter(a => a.courseId === c.id && a.categoryId === cat.id);
      const totalPossible = inCat.reduce((sum, a) => sum + (num(a.pointsPossible) ?? 0), 0);
      const weight = num(cat.weightPercent) ?? 0;
      for (const a of inCat) {
        const possible = num(a.pointsPossible) ?? 0;
        if (possible <= 0 || totalPossible <= 0) continue;
        items.push({
          id: a.id, courseId: c.id, name: str(a.name, 'Untitled'),
          earned: num(a.scoreEarned), outOf: possible, worth: (weight * possible) / totalPossible,
          counted: true, bonus: false, date: a.date,
          note: optStr(a.note) ?? optStr(cat.name),
        });
      }
    }
    // v1 courses were graded as a percentage of 100 with no separate final exam.
    return { ...c, internalMax: 100, mode: 'items' };
  });

  return normalizeStore({ ...raw, courses, items, tasks: [] });
}

// ---------- load / save ----------
export type LoadResult = { store: Store; issue: null | { message: string; raw: string | null }; migrated: boolean };

export function loadStore(): LoadResult {
  try {
    const saved = localStorage.getItem(STORE_KEY);
    if (saved !== null) {
      let parsed: unknown;
      try { parsed = JSON.parse(saved); } catch { parsed = undefined; }
      const store = parsed === undefined ? null : normalizeStore(parsed);
      if (store) return { store, issue: null, migrated: false };
      return {
        store: emptyStore(), migrated: false,
        issue: { message: 'The saved data on this device could not be read. Nothing has been deleted or overwritten.', raw: saved },
      };
    }
    const old = localStorage.getItem(OLD_STORE_KEY);
    if (old !== null) {
      try {
        const migrated = migrateV1(JSON.parse(old));
        if (migrated) return { store: migrated, issue: null, migrated: true };
      } catch { /* ignore, start fresh; the old key is left untouched */ }
    }
    return { store: emptyStore(), issue: null, migrated: false };
  } catch {
    return {
      store: emptyStore(), migrated: false,
      issue: { message: 'This browser is blocking storage, so nothing you enter can be kept. Open the app in a normal (not private) tab.', raw: null },
    };
  }
}

export type SaveResult = { ok: true; at: number } | { ok: false; error: string };

/** Writes the store, then reads it back to make sure it is really there. */
export function persistStore(store: Store): SaveResult {
  try {
    const json = JSON.stringify(store);
    localStorage.setItem(STORE_KEY, json);
    if (localStorage.getItem(STORE_KEY) !== json) return { ok: false, error: 'The browser accepted the save but the data did not stick.' };
    return { ok: true, at: Date.now() };
  } catch {
    return { ok: false, error: 'The browser refused to save (storage full or blocked).' };
  }
}

/** Keeps damaged data under another key so "start fresh" can never destroy it. */
export function stashDamaged(raw: string) {
  try { localStorage.setItem(`${CORRUPT_PREFIX}${Date.now()}`, raw); } catch { /* nothing more we can do */ }
}

export function backupFileName() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `grade-tracker-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}

export function parseBackup(text: string): Store | null {
  try { return normalizeStore(JSON.parse(text)); } catch { return null; }
}
