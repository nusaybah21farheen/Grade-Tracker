import { useState, type FormEvent } from 'react';
import {
  fmt, itemWorth, letterGrade, plansForAllLetters, planForLetter, sortedScale, summarizeCourse,
  type Course, type CourseSummary, type Item,
} from '@/lib/grade-calculations';
import type { Api } from '@/lib/api';
import { Icon } from '@/components/icon';
import { Meter, letterTone } from '@/components/meter';
import { breakdown, marksText } from './courses';

const numOrUndef = (text: string) => (text.trim() === '' ? undefined : Number(text));

export function CoursePage({ api, courseId }: { api: Api; courseId: string }) {
  const { store } = api;
  const course = store.courses.find(c => c.id === courseId);
  if (!course) {
    return <main><div className="card empty"><p>This course no longer exists.</p><button className="btn" onClick={() => api.go('/')}>Back to courses</button></div></main>;
  }
  const items = store.items.filter(i => i.courseId === course.id);
  const s = summarizeCourse(course, store.items);
  const update = (patch: Partial<Course>, message?: string) =>
    api.commit(st => ({ ...st, courses: st.courses.map(c => (c.id === course.id ? { ...c, ...patch } : c)) }), message);
  const showMeter = course.mode === 'items' || course.internalTotal !== undefined;
  const bar = breakdown(s);

  return (
    <main>
      <div className="card hero">
        <div className="hero-top">
          <span className={`hero-letter tone-${letterTone(s.letter)}`}>{s.letter}</span>
          <span className="hero-marks num">
            <b>{marksText(course, s) || '—'}</b>
            <small>{s.finalScore !== undefined ? 'Total' : 'Internal'}</small>
          </span>
          <span className="hero-credits">{course.creditHours} credit hours</span>
        </div>
        {showMeter && <Meter large earned={bar.earned} gradedWorth={bar.graded} max={bar.max} />}
        {showMeter && (
          <div className="legend num">
            <div><b>{fmt(bar.earned)}</b><small>Earned</small></div>
            <div><b>{fmt(bar.missed)}</b><small>Missed</small></div>
            <div><b>{fmt(bar.left)}</b><small>Left</small></div>
            <div><b>{s.percent === null ? '—' : `${Math.round(s.percent * 10) / 10}%`}</b><small>Average</small></div>
          </div>
        )}
        {s.bonus > 0 && <span className="pill">Includes +{fmt(s.bonus)} bonus</span>}
        {s.finalScore !== undefined && <div className="hero-final num"><span>Final exam</span><b>{fmt(s.finalScore)} / {s.finalMax}</b></div>}
      </div>

      {course.mode === 'items' && <WorkSection api={api} course={course} items={items} />}

      {course.mode === 'totals'
        ? <TotalsEditor course={course} summary={s} onSave={(patch, message) => update(patch, message)} disabled={!api.canWrite} />
        : <FinalEditor course={course} summary={s} onSave={(patch, message) => update(patch, message)} disabled={!api.canWrite} />}

      {!s.complete && <TargetSection course={course} summary={s} onPick={target => update({ target }, target ? 'Goal saved' : 'Goal cleared')} disabled={!api.canWrite} />}

      <div className="btn-row" style={{ marginTop: 26 }}>
        <button className="btn" onClick={() => update({ archived: !course.archived }, course.archived ? 'Course restored' : 'Course archived')} disabled={!api.canWrite}>{course.archived ? 'Restore course' : 'Archive course'}</button>
      </div>
    </main>
  );
}

// ---------- coursework list ----------
function WorkSection({ api, course, items }: { api: Api; course: Course; items: Item[] }) {
  const countedWorth = items.filter(i => i.counted && !i.bonus).reduce((sum, i) => sum + itemWorth(i), 0);
  const toggle = (item: Item) => api.commit(st => ({ ...st, items: st.items.map(i => (i.id === item.id ? { ...i, counted: !i.counted } : i)) }));
  return (
    <>
      <div className="section-title">
        <span>Coursework</span>
        <button className="btn small primary" onClick={() => api.open({ kind: 'item', courseId: course.id })} disabled={!api.canWrite}><Icon name="plus" size={16} />Add</button>
      </div>
      {items.length ? (
        <div className="group">
          {items.map(item => {
            const detail = [
              item.bonus ? 'Bonus' : null,
              !item.bonus && item.worth !== undefined ? `counts as ${fmt(item.worth)}` : null,
              item.date ? new Date(`${item.date}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : null,
              item.note ?? null,
              !item.counted ? 'not counted' : null,
            ].filter(Boolean).join(', ');
            return (
              <div className={`row ${item.counted ? '' : 'dim'}`} key={item.id}>
                <input type="checkbox" checked={item.counted} onChange={() => toggle(item)} disabled={!api.canWrite} aria-label={`Count ${item.name} in total`} />
                <button className="row-main" onClick={() => api.open({ kind: 'item', courseId: course.id, item })}>
                  <span className="row-title">{item.name}</span>
                  {detail && <span className="row-sub">{detail}</span>}
                </button>
                <span className="row-end num">
                  {item.earned === undefined ? <span className="score pending">Not graded</span>
                    : item.bonus ? <span className="score">+{fmt(item.earned)}</span>
                    : <span className="score">{fmt(item.earned)} / {fmt(item.outOf)}</span>}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card empty"><p>No coursework yet.</p><button className="btn primary" onClick={() => api.open({ kind: 'item', courseId: course.id })} disabled={!api.canWrite}><Icon name="plus" size={16} />Add coursework</button></div>
      )}
      {countedWorth > course.internalMax + 1e-9 && <p className="hint warn">Counted work is {fmt(countedWorth)} marks, over {course.internalMax}.</p>}
    </>
  );
}

// ---------- final exam (item mode) ----------
function FinalEditor({ course, summary, onSave, disabled }: { course: Course; summary: CourseSummary; onSave: (patch: Partial<Course>, message: string) => void; disabled: boolean }) {
  const [text, setText] = useState(course.final === undefined ? '' : String(course.final));
  const [error, setError] = useState('');
  if (summary.finalMax <= 0) return null;
  function submit(e: FormEvent) {
    e.preventDefault();
    const value = numOrUndef(text);
    if (value !== undefined && (!Number.isFinite(value) || value < 0)) return setError('Enter a valid mark.');
    setError('');
    onSave({ final: value }, value === undefined ? 'Final exam cleared' : 'Final exam saved');
  }
  return (
    <>
      <div className="section-title"><span>Final exam</span></div>
      <form className="group" onSubmit={submit}>
        <div className="row">
          <span className="row-main"><span className="row-title">Mark</span></span>
          <span className="inline-input num">
            <input type="number" inputMode="decimal" step="any" value={text} onChange={e => setText(e.target.value)} aria-label="Final exam mark" placeholder="—" disabled={disabled} />
            <span>/ {summary.finalMax}</span>
          </span>
          <button className="btn small primary" type="submit" disabled={disabled}>Save</button>
        </div>
      </form>
      {error && <p className="error">{error}</p>}
    </>
  );
}

// ---------- totals mode (past semesters) ----------
function TotalsEditor({ course, summary, onSave, disabled }: { course: Course; summary: CourseSummary; onSave: (patch: Partial<Course>, message: string) => void; disabled: boolean }) {
  const [internal, setInternal] = useState(course.internalTotal === undefined ? '' : String(course.internalTotal));
  const [final, setFinal] = useState(course.final === undefined ? '' : String(course.final));
  const [letter, setLetter] = useState(course.letterOverride ?? '');
  const [error, setError] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    const internalTotal = numOrUndef(internal);
    const finalScore = numOrUndef(final);
    if ([internalTotal, finalScore].some(v => v !== undefined && (!Number.isFinite(v) || v < 0))) return setError('Marks must be numbers, 0 or more.');
    setError('');
    onSave({ internalTotal, final: finalScore, letterOverride: letter || undefined }, 'Saved');
  }
  return (
    <>
      <div className="section-title"><span>Totals</span></div>
      <form className="card" onSubmit={submit} style={{ padding: 16 }}>
        <div className="field">
          <label>Internal total (out of {summary.internalMax})<input type="number" inputMode="decimal" step="any" value={internal} onChange={e => setInternal(e.target.value)} disabled={disabled} /></label>
        </div>
        {summary.finalMax > 0 && (
          <div className="field">
            <label>Final exam mark (out of {summary.finalMax}) <span className="opt">(optional)</span><input type="number" inputMode="decimal" step="any" value={final} onChange={e => setFinal(e.target.value)} disabled={disabled} /></label>
          </div>
        )}
        <div className="field">
          <label>Final letter grade <span className="opt">(optional)</span>
            <select value={letter} onChange={e => setLetter(e.target.value)} disabled={disabled}>
              <option value="">Calculate from marks</option>
              {sortedScale(course.gradeScale).map(g => <option key={g.letter} value={g.letter}>{g.letter}</option>)}
            </select>
          </label>
        </div>
        {error && <p className="error">{error}</p>}
        <button className="btn primary wide" type="submit" disabled={disabled}>Save totals</button>
      </form>
    </>
  );
}

// ---------- goal ----------
function TargetSection({ course, summary, onPick, disabled }: { course: Course; summary: CourseSummary; onPick: (letter: string | undefined) => void; disabled: boolean }) {
  const plan = course.target ? planForLetter(course, summary, course.target) : null;
  const all = plansForAllLetters(course, summary);
  const hasFinalLeft = summary.finalScore === undefined && summary.finalMax > 0;
  const best = plan ? letterGrade(plan.maxPossible, course.gradeScale) : '';
  return (
    <>
      <div className="section-title"><span>Goal</span></div>
      <div className="chips" role="group" aria-label="Expected grade">
        {sortedScale(course.gradeScale).filter(g => g.minimumPercent > 0).map(g => (
          <button key={g.letter} className="chip" aria-pressed={course.target === g.letter} disabled={disabled} onClick={() => onPick(course.target === g.letter ? undefined : g.letter)}>{g.letter}</button>
        ))}
      </div>
      {plan && (
        <div className="tiles num" style={{ marginTop: 0 }}>
          {plan.status === 'secured' && <div className="tile ok"><small>{plan.letter}</small><b>Secured</b></div>}
          {plan.status === 'unreachable' && (
            <>
              <div className="tile bad"><small>{plan.letter}</small><b>Out of reach</b></div>
              <div className="tile"><small>Best possible</small><b>{fmt(plan.maxPossible)} ({best})</b></div>
            </>
          )}
          {plan.status === 'open' && (
            <>
              <div className="tile"><small>More marks</small><b>{fmt(plan.need)}</b></div>
              <div className="tile"><small>Available</small><b>{fmt(plan.available)}</b></div>
              {plan.finalIfAllInternal !== null && <div className="tile"><small>On the final</small><b>{fmt(plan.finalIfAllInternal)} / {summary.finalMax}</b></div>}
            </>
          )}
        </div>
      )}
      {all.length > 0 && (
        <details className="group" style={{ marginTop: 10 }}>
          <summary>All grades</summary>
          <div className="num">
            <div className="plan-head"><span>Grade</span><span>More marks</span><span>{hasFinalLeft ? 'On the final' : ''}</span></div>
            {all.map(p => (
              <div key={p.letter} className={`plan-row ${course.target === p.letter ? 'target' : ''}`}>
                <b>{p.letter}</b>
                <span>{p.status === 'secured' ? 'Secured' : p.status === 'unreachable' ? 'Out of reach' : fmt(p.need)}</span>
                <span>{hasFinalLeft && p.status === 'open' && p.finalIfAllInternal !== null ? `${fmt(p.finalIfAllInternal)} / ${summary.finalMax}` : ''}</span>
              </div>
            ))}
          </div>
        </details>
      )}
    </>
  );
}
