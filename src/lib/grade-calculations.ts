// All grade maths lives here so it can be checked without the UI.
//
// Model: every course is out of 100 = internal marks (60, 70 or whatever the
// course uses) + final exam marks (the rest). Each piece of coursework is
// "earned / out of" and carries some number of internal marks ("worth").

export const TOTAL_MAX = 100;
const EPS = 1e-9;

export type GradeScaleEntry = { letter: string; minimumPercent: number };
export type GradePoints = Record<string, number>;

export type Item = {
  id: string;
  courseId: string;
  name: string;
  earned?: number;   // undefined = not graded yet
  outOf: number;     // what the mark is out of (0 for pure bonus marks)
  worth?: number;    // internal marks this item carries; defaults to outOf
  counted: boolean;  // false = left out of the total (e.g. a worse quiz)
  bonus: boolean;    // bonus marks are added on top and never raise the maximum
  date?: string;
  note?: string;
};

export type Course = {
  id: string;
  termId: string;
  name: string;
  creditHours: number;
  archived: boolean;
  internalMax: number;          // internal marks available, e.g. 60 or 70
  mode: 'items' | 'totals';     // 'totals' = just type the final numbers (old semesters)
  gradeScale: GradeScaleEntry[];
  final?: number;               // final exam mark, out of TOTAL_MAX - internalMax
  target?: string;              // expected grade (a letter from the scale)
  internalTotal?: number;       // totals mode: internal marks earned
  letterOverride?: string;      // totals mode: official letter, if you only know that
  color?: number;               // index into the subject colour list
};

export type Task = {
  id: string;
  title: string;
  courseId?: string;
  due?: string;
  done: boolean;
  createdAt: number;
};

export type CalendarEvent = { id: string; title: string; date: string; time: string; description?: string };

export const DEFAULT_GRADE_POINTS: GradePoints = {
  'A+': 4, A: 4, 'B+': 3.3, B: 3, 'C+': 2.3, C: 2, 'D+': 1.3, D: 1, F: 0,
};

export function standardGradeScale(): GradeScaleEntry[] {
  return [
    { letter: 'A+', minimumPercent: 95 },
    { letter: 'A', minimumPercent: 90 },
    { letter: 'B+', minimumPercent: 85 },
    { letter: 'B', minimumPercent: 80 },
    { letter: 'C+', minimumPercent: 75 },
    { letter: 'C', minimumPercent: 70 },
    { letter: 'D+', minimumPercent: 65 },
    { letter: 'D', minimumPercent: 60 },
    { letter: 'F', minimumPercent: 0 },
  ];
}

export function oldDefaultGradeScale(): GradeScaleEntry[] {
  return [
    { letter: 'A', minimumPercent: 93 }, { letter: 'A-', minimumPercent: 90 },
    { letter: 'B+', minimumPercent: 87 }, { letter: 'B', minimumPercent: 83 },
    { letter: 'B-', minimumPercent: 80 }, { letter: 'C+', minimumPercent: 77 },
    { letter: 'C', minimumPercent: 73 }, { letter: 'C-', minimumPercent: 70 },
    { letter: 'D+', minimumPercent: 67 }, { letter: 'D', minimumPercent: 63 },
    { letter: 'D-', minimumPercent: 60 }, { letter: 'F', minimumPercent: 0 },
  ];
}

export function sortedScale(scale: GradeScaleEntry[]) {
  return [...scale].sort((a, b) => b.minimumPercent - a.minimumPercent || a.letter.localeCompare(b.letter));
}

export function letterGrade(percent: number | null, scale: GradeScaleEntry[]) {
  if (percent === null) return '—';
  // Compare with a tiny tolerance so 89.9999999 from float maths still counts as 90.
  return sortedScale(scale).find(entry => percent + 1e-7 >= entry.minimumPercent)?.letter ?? '—';
}

export const finalMaxOf = (course: Pick<Course, 'internalMax'>) => Math.max(0, TOTAL_MAX - course.internalMax);
export const itemWorth = (item: Item) => (item.worth !== undefined && item.worth > 0 ? item.worth : item.outOf);

/** Round for display / storage without float noise: 12.300000000000001 -> 12.3 */
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const fmt = (n: number) => String(round2(n));

export type CourseSummary = {
  internalMax: number;
  finalMax: number;
  earned: number;          // internal marks earned so far (counted work + bonus)
  bonus: number;           // part of `earned` that came from bonus marks
  gradedWorth: number;     // internal marks that have been graded (the denominator for "so far")
  pending: number;         // internal marks not graded yet = internalMax - gradedWorth
  finalScore?: number;
  total: number;           // earned + final (if entered)
  totalMax: number;        // the maximum that `total` is measured against right now
  percent: number | null;  // standing on everything graded so far
  letter: string;          // '—' when nothing is graded
  complete: boolean;       // final entered, or an official letter was given
  gradedCount: number;
};

export function summarizeCourse(course: Course, allItems: Item[]): CourseSummary {
  const internalMax = course.internalMax;
  const finalMax = finalMaxOf(course);
  let earned = 0;
  let bonus = 0;
  let gradedWorth = 0;
  let gradedCount = 0;

  if (course.mode === 'totals') {
    if (course.internalTotal !== undefined) {
      earned = course.internalTotal;
      gradedWorth = internalMax;
      gradedCount = 1;
    }
  } else {
    for (const item of allItems) {
      if (item.courseId !== course.id || !item.counted || item.earned === undefined) continue;
      gradedCount += 1;
      if (item.bonus) {
        earned += item.earned;
        bonus += item.earned;
      } else if (item.outOf > 0) {
        earned += (item.earned / item.outOf) * itemWorth(item);
        gradedWorth += itemWorth(item);
      }
    }
  }

  const finalScore = course.final;
  const finalEntered = finalScore !== undefined;
  const obtained = earned + (finalEntered ? finalScore : 0);
  const basis = gradedWorth + (finalEntered ? finalMax : 0);
  const percent = basis > EPS ? (obtained / basis) * 100 : null;
  const pending = Math.max(0, internalMax - gradedWorth);
  const letter = course.letterOverride ?? letterGrade(percent, course.gradeScale);

  return {
    internalMax,
    finalMax,
    earned,
    bonus,
    gradedWorth,
    pending: pending < EPS ? 0 : pending,
    finalScore,
    total: obtained,
    totalMax: basis,
    percent,
    letter,
    complete: finalEntered || course.letterOverride !== undefined,
    gradedCount,
  };
}

export type TargetPlan = {
  letter: string;
  needTotal: number;       // marks out of TOTAL_MAX the grade starts at
  secured: number;         // marks already locked in (internal so far + final if entered)
  need: number;            // more marks required (<= 0 means already secured)
  available: number;       // marks still to be earned (pending internal + final not yet taken)
  pending: number;         // pending internal marks
  finalLeft: number;       // final exam marks still to come (0 if already taken)
  maxPossible: number;     // best possible total
  status: 'secured' | 'open' | 'unreachable';
  finalIfAllInternal: number | null;  // final needed if every pending internal mark is earned
  finalIfNoInternal: number | null;   // final needed if no more internal marks come in (null if impossible)
};

export function planForLetter(course: Course, summary: CourseSummary, letter: string): TargetPlan | null {
  const entry = course.gradeScale.find(item => item.letter === letter);
  if (!entry) return null;
  const needTotal = (entry.minimumPercent / 100) * TOTAL_MAX;
  const finalEntered = summary.finalScore !== undefined;
  const finalLeft = finalEntered ? 0 : summary.finalMax;
  const secured = summary.earned + (finalEntered ? summary.finalScore ?? 0 : 0);
  const available = summary.pending + finalLeft;
  const need = needTotal - secured;
  const maxPossible = secured + available;
  const status: TargetPlan['status'] = need <= EPS ? 'secured' : need > available + EPS ? 'unreachable' : 'open';
  return {
    letter,
    needTotal,
    secured,
    need,
    available,
    pending: summary.pending,
    finalLeft,
    maxPossible,
    status,
    finalIfAllInternal: finalLeft > 0 && status === 'open' ? Math.max(0, need - summary.pending) : null,
    finalIfNoInternal: finalLeft > 0 && status === 'open' && need <= finalLeft + EPS ? need : null,
  };
}

export function plansForAllLetters(course: Course, summary: CourseSummary): TargetPlan[] {
  return sortedScale(course.gradeScale)
    .filter(entry => entry.minimumPercent > 0)
    .flatMap(entry => {
      const plan = planForLetter(course, summary, entry.letter);
      return plan ? [plan] : [];
    });
}

export function weightedGpa(courses: Course[], items: Item[], gradePoints: GradePoints) {
  let points = 0;
  let credits = 0;
  let inProgress = 0;
  const excluded: Course[] = [];
  for (const course of courses) {
    const summary = summarizeCourse(course, items);
    if (summary.letter === '—') continue;
    const mapped = gradePoints[summary.letter];
    if (mapped === undefined || !Number.isFinite(mapped)) {
      excluded.push(course);
      continue;
    }
    points += mapped * course.creditHours;
    credits += course.creditHours;
    if (!summary.complete) inProgress += 1;
  }
  return { gpa: credits > 0 ? points / credits : null, credits, excluded, inProgress };
}
