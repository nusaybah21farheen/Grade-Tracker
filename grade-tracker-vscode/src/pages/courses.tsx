import { useState } from 'react';
import { TOTAL_MAX, fmt, summarizeCourse, planForLetter, weightedGpa, type Course, type CourseSummary } from '@/lib/grade-calculations';
import { courseColor } from '@/lib/appearance';
import type { Api } from '@/lib/api';
import { Icon } from '@/components/icon';
import { Meter, letterTone } from '@/components/meter';

/** "48.5 / 60" for the internal, or the running total once the final exam is in. */
export function marksText(course: Course, s: CourseSummary) {
  if (s.finalScore !== undefined) return `${fmt(s.total)} / ${fmt(s.totalMax)}`;
  if (course.mode === 'totals' && course.internalTotal === undefined) return '';
  return `${fmt(s.earned)} / ${fmt(s.internalMax)}`;
}

/** Numbers behind the progress bar: the internal until the final exam is in, then the whole course. */
export function breakdown(s: CourseSummary) {
  if (s.finalScore !== undefined) {
    const max = TOTAL_MAX;
    return { earned: s.total, graded: s.totalMax, max, missed: Math.max(0, s.totalMax - s.total), left: Math.max(0, max - s.totalMax) };
  }
  return { earned: s.earned, graded: s.gradedWorth, max: s.internalMax, missed: Math.max(0, s.gradedWorth - s.earned), left: s.pending };
}

function targetPill(course: Course, s: CourseSummary): { text: string; kind: '' | 'ok' | 'bad' } | null {
  if (!course.target || s.complete) return null;
  const plan = planForLetter(course, s, course.target);
  if (!plan) return null;
  if (plan.status === 'secured') return { text: `${plan.letter} secured`, kind: 'ok' };
  if (plan.status === 'unreachable') return { text: `${plan.letter} out of reach`, kind: 'bad' };
  return { text: `${fmt(plan.need)} more for ${plan.letter}`, kind: '' };
}

/** The semester name doubles as the switcher. */
export function TermTitle({ api }: { api: Api }) {
  const { store, viewTermId } = api;
  const term = store.terms.find(t => t.id === viewTermId) ?? store.terms[0];
  if (!term) return <>Courses</>;
  return (
    <label className="term-title">
      <select aria-label="Semester" value={term.id} onChange={e => api.setViewTermId(e.target.value)}>
        {store.terms.map(t => <option key={t.id} value={t.id}>{t.name}{t.isCurrent ? ' (current)' : ''}</option>)}
      </select>
      <span className="term-title-text">{term.name}</span>
      <Icon name="down" size={20} />
    </label>
  );
}

const DISMISS_KEY = 'grade-tracker-backup-dismissed';

export function CoursesPage({ api }: { api: Api }) {
  const { store, viewTermId } = api;
  const [dismissedAt, setDismissedAt] = useState(() => { try { return Number(localStorage.getItem(DISMISS_KEY)) || 0; } catch { return 0; } });
  const term = store.terms.find(t => t.id === viewTermId) ?? store.terms[0];
  const termCourses = store.courses.filter(c => c.termId === term?.id);
  const visible = termCourses.filter(c => !c.archived);
  const archived = termCourses.filter(c => c.archived);
  const termGpa = weightedGpa(termCourses, store.items, store.gradePoints);
  const allGpa = weightedGpa(store.courses, store.items, store.gradePoints);
  const daysSinceBackup = store.lastBackup ? Math.floor((Date.now() - new Date(store.lastBackup).getTime()) / 86400000) : null;
  const hasData = store.courses.length > 0;
  const showBanner = hasData && (daysSinceBackup === null || daysSinceBackup >= 14) && Date.now() - dismissedAt > 7 * 86400000;
  const dismiss = () => { const now = Date.now(); setDismissedAt(now); try { localStorage.setItem(DISMISS_KEY, String(now)); } catch { /* fine */ } };

  if (!store.terms.length) {
    return (
      <main>
        <div className="card empty">
          <p>Add a semester to get started. Past semesters work too.</p>
          <button className="btn primary" onClick={() => api.open({ kind: 'term' })} disabled={!api.canWrite}><Icon name="plus" size={16} />Add semester</button>
        </div>
      </main>
    );
  }

  const card = (course: Course) => {
    const s = summarizeCourse(course, store.items);
    const marks = marksText(course, s);
    const pill = targetPill(course, s);
    const showMeter = course.mode === 'items' || course.internalTotal !== undefined;
    const bar = breakdown(s);
    return (
      <button key={course.id} className="card course-card" onClick={() => api.go(`/course/${course.id}`)} style={course.archived ? { opacity: 0.6 } : undefined}>
        <span className="course-top">
          <i className="dot" style={{ background: courseColor(course, store.courses) }} />
          <span className="course-name">{course.name}</span>
          <span className={`letter tone-${letterTone(s.letter)}`}>{s.letter}</span>
        </span>
        {(showMeter || marks) && (
          <span className="course-bar">
            {showMeter ? <Meter earned={bar.earned} gradedWorth={bar.graded} max={bar.max} /> : <span style={{ flex: 1 }} />}
            {marks && <span className="marks num">{marks}</span>}
          </span>
        )}
        {(pill || course.mode === 'totals' || s.finalScore !== undefined) && (
          <span className="course-foot">
            {s.finalScore !== undefined && <span className="pill plain num">Final {fmt(s.finalScore)} / {s.finalMax}</span>}
            {pill && <span className={`pill ${pill.kind}`}>{pill.text}</span>}
            {course.mode === 'totals' && <span className="pill plain">Totals only</span>}
          </span>
        )}
      </button>
    );
  };

  return (
    <main>
      <div className="card gpa">
        <div><small>Semester GPA</small><b className="num">{termGpa.gpa === null ? '—' : termGpa.gpa.toFixed(2)}</b></div>
        <div><small>Cumulative GPA</small><b className="num">{allGpa.gpa === null ? '—' : allGpa.gpa.toFixed(2)}</b></div>
      </div>

      {showBanner && (
        <div className="banner">
          <span>{daysSinceBackup === null ? 'No backup saved yet.' : `Last backup ${daysSinceBackup} days ago.`}</span>
          <button className="btn small" onClick={() => api.go('/settings')}>Back up</button>
          <button className="icon-btn" style={{ width: 34, height: 34 }} onClick={dismiss} aria-label="Dismiss"><Icon name="close" size={16} /></button>
        </div>
      )}

      <div className="section-title"><span>Courses</span></div>
      {visible.length ? <div className="cards">{visible.map(card)}</div> : (
        <div className="card empty">
          <p>No courses in this semester yet.</p>
          <button className="btn primary" onClick={() => api.open({ kind: 'course' })} disabled={!api.canWrite}><Icon name="plus" size={16} />Add course</button>
        </div>
      )}
      {archived.length > 0 && (
        <>
          <div className="section-title"><span>Archived</span></div>
          <div className="cards">{archived.map(card)}</div>
        </>
      )}
    </main>
  );
}
