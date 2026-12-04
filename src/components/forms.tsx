import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Icon } from './icon';
import { standardGradeScale, type CalendarEvent, type Course, type GradeScaleEntry, type Item, type Task } from '@/lib/grade-calculations';
import type { Term } from '@/lib/store';
import { COURSE_COLORS } from '@/lib/appearance';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = previous; };
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <header className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </header>
        {children}
      </section>
    </div>
  );
}

function Field({ label, optional, hint, children }: { label: string; optional?: boolean; hint?: string; children: ReactNode }) {
  return (
    <div className="field">
      <label>{label}{optional && <span className="opt"> (optional)</span>}{children}</label>
    </div>
  );
}

const toNumber = (text: string) => (text.trim() === '' ? undefined : Number(text));

function Actions({ onDelete, deleteLabel, submitLabel }: { onDelete?: () => void; deleteLabel?: string; submitLabel: string }) {
  return (
    <div className="sheet-actions">
      {onDelete && <button type="button" className="btn danger" onClick={onDelete}>{deleteLabel ?? 'Delete'}</button>}
      <span className="grow" />
      <button type="submit" className="btn primary">{submitLabel}</button>
    </div>
  );
}

// ---------- course ----------
export type CourseValues = Pick<Course, 'name' | 'creditHours' | 'internalMax' | 'mode' | 'gradeScale' | 'color'>;

export function CourseForm({ course, defaultMode, defaultColor, onSave, onDelete }: {
  course?: Course; defaultMode: 'items' | 'totals'; defaultColor: number; onSave: (values: CourseValues) => void; onDelete?: () => void;
}) {
  const startMax = course?.internalMax ?? 60;
  const [name, setName] = useState(course?.name ?? '');
  const [credits, setCredits] = useState(String(course?.creditHours ?? 3));
  const [maxChoice, setMaxChoice] = useState<'60' | '70' | 'other'>(startMax === 60 ? '60' : startMax === 70 ? '70' : 'other');
  const [otherMax, setOtherMax] = useState(String(startMax));
  const [mode, setMode] = useState<'items' | 'totals'>(course?.mode ?? defaultMode);
  const [color, setColor] = useState(defaultColor);
  const [scale, setScale] = useState(() => (course?.gradeScale ?? standardGradeScale()).map((g: GradeScaleEntry) => ({ letter: g.letter, min: String(g.minimumPercent) })));
  const [error, setError] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    const internalMax = maxChoice === 'other' ? Number(otherMax) : Number(maxChoice);
    const creditHours = Number(credits);
    if (!name.trim()) return setError('Enter a course name.');
    if (!Number.isFinite(creditHours) || creditHours < 0.5 || creditHours > 30) return setError('Credit hours must be between 0.5 and 30.');
    if (!Number.isFinite(internalMax) || internalMax <= 0 || internalMax > 100) return setError('Internal marks must be between 1 and 100.');
    const letters = scale.map(row => row.letter.trim());
    if (letters.some(l => !l)) return setError('Every grade row needs a letter.');
    if (new Set(letters.map(l => l.toUpperCase())).size !== letters.length) return setError('Each letter can only appear once.');
    const mins = scale.map(row => Number(row.min));
    if (mins.some(m => !Number.isFinite(m) || m < 0 || m > 100)) return setError('Grade minimums must be between 0 and 100.');
    if (!mins.includes(0)) return setError('One grade must start at 0% so every score gets a letter.');
    onSave({ name: name.trim(), creditHours, internalMax, mode, color, gradeScale: letters.map((letter, i) => ({ letter, minimumPercent: mins[i] })) });
  }

  return (
    <form onSubmit={submit}>
      <Field label="Course name"><input type="text" autoFocus value={name} onChange={e => setName(e.target.value)} maxLength={80} placeholder="e.g. SWE 302" /></Field>
      <div className="field">
        <span className="label">Internal marks are out of</span>
        <div className="segmented">
          {(['60', '70', 'other'] as const).map(choice => (
            <button type="button" key={choice} className="seg" aria-pressed={maxChoice === choice} onClick={() => setMaxChoice(choice)}>{choice === 'other' ? 'Other' : choice}</button>
          ))}
        </div>
        {maxChoice === 'other' && <input type="number" inputMode="decimal" style={{ marginTop: 8 }} value={otherMax} onChange={e => setOtherMax(e.target.value)} aria-label="Internal marks" />}
      </div>
      <div className="field">
        <span className="label">Enter marks</span>
        <div className="segmented">
          <button type="button" className="seg" aria-pressed={mode === 'items'} onClick={() => setMode('items')}>Item by item</button>
          <button type="button" className="seg" aria-pressed={mode === 'totals'} onClick={() => setMode('totals')}>Totals only</button>
        </div>
      </div>
      <div className="split">
        <Field label="Credit hours"><input type="number" inputMode="decimal" step="0.5" value={credits} onChange={e => setCredits(e.target.value)} /></Field>
        <div className="field">
          <span className="label">Color</span>
          <div className="swatches" style={{ gap: 6 }}>
            {COURSE_COLORS.map((c, i) => (
              <button type="button" key={c} className="swatch" style={{ background: c, width: 26, height: 26 }} aria-pressed={color === i} aria-label={`Color ${i + 1}`} onClick={() => setColor(i)} />
            ))}
          </div>
        </div>
      </div>
      <details className="group" style={{ marginBottom: 14 }}>
        <summary>Letter grade scale</summary>
        <div className="details-body">
          {scale.map((row, index) => (
            <div className="scale-row" key={index}>
              <input type="text" aria-label={`Letter ${index + 1}`} value={row.letter} maxLength={8} onChange={e => setScale(rows => rows.map((r, i) => i === index ? { ...r, letter: e.target.value } : r))} />
              <input type="number" inputMode="decimal" aria-label={`Minimum percent for ${row.letter || 'row ' + (index + 1)}`} value={row.min} onChange={e => setScale(rows => rows.map((r, i) => i === index ? { ...r, min: e.target.value } : r))} />
              <button type="button" className="icon-btn" aria-label={`Remove ${row.letter || 'row'}`} disabled={scale.length <= 1} onClick={() => setScale(rows => rows.filter((_, i) => i !== index))}><Icon name="trash" size={18} /></button>
            </div>
          ))}
          <button type="button" className="btn small" onClick={() => setScale(rows => [...rows, { letter: '', min: '0' }])}><Icon name="plus" size={16} />Add grade</button>
        </div>
      </details>
      {error && <p className="error" role="alert">{error}</p>}
      <Actions submitLabel={course ? 'Save' : 'Add course'} onDelete={onDelete} deleteLabel="Delete course" />
    </form>
  );
}

// ---------- coursework ----------
export type ItemValues = Omit<Item, 'id' | 'courseId'>;
const QUICK_NAMES = ['Midterm', 'Quiz', 'Assignment', 'Project', 'Lab', 'Attendance'];

export function ItemForm({ item, internalMax, onSave, onDelete }: { item?: Item; internalMax: number; onSave: (values: ItemValues, addAnother: boolean) => void; onDelete?: () => void }) {
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(item?.name ?? '');
  const [bonus, setBonus] = useState(item?.bonus ?? false);
  const [earned, setEarned] = useState(item?.earned === undefined ? '' : String(item.earned));
  const [outOf, setOutOf] = useState(item ? (item.bonus ? '' : String(item.outOf)) : '');
  const [worth, setWorth] = useState(item?.worth === undefined ? '' : String(item.worth));
  const [counted, setCounted] = useState(item?.counted ?? true);
  const [date, setDate] = useState(item?.date ?? '');
  const [note, setNote] = useState(item?.note ?? '');
  const [error, setError] = useState('');

  const earnedN = toNumber(earned);
  const outOfN = toNumber(outOf);

  function build(): ItemValues | null {
    if (!name.trim()) { setError('Enter a name.'); return null; }
    if (earnedN !== undefined && (!Number.isFinite(earnedN) || earnedN < 0)) { setError('Marks earned must be a number, 0 or more.'); return null; }
    const base = { name: name.trim(), counted, date: date || undefined, note: note.trim() || undefined };
    if (bonus) {
      if (earnedN === undefined) { setError('Enter the bonus marks you got.'); return null; }
      return { ...base, bonus: true, earned: earnedN, outOf: 0, worth: undefined };
    }
    if (outOfN === undefined || !Number.isFinite(outOfN) || outOfN <= 0) { setError('Enter what it is out of.'); return null; }
    const worthN = toNumber(worth);
    if (worthN !== undefined && (!Number.isFinite(worthN) || worthN <= 0)) { setError('"Counts as" must be more than 0, or leave it empty.'); return null; }
    return { ...base, bonus: false, earned: earnedN, outOf: outOfN, worth: worthN !== undefined && worthN !== outOfN ? worthN : undefined };
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const values = build();
    if (values) onSave(values, false);
  }
  function addAnother() {
    const values = build();
    if (!values) return;
    onSave(values, true);
    setName(''); setEarned(''); setDate(''); setNote(''); setWorth(''); setCounted(true); setError('');
    nameRef.current?.focus();
  }

  return (
    <form onSubmit={submit}>
      <Field label="Name"><input ref={nameRef} type="text" autoFocus value={name} onChange={e => setName(e.target.value)} maxLength={100} placeholder="e.g. Midterm 1, Quiz 2" /></Field>
      {!item && (
        <div className="chips tight" style={{ marginTop: -4, marginBottom: 10 }}>
          {QUICK_NAMES.map(q => (
            <button type="button" key={q} className="chip" style={{ minHeight: 32, padding: '0 12px', fontSize: 13 }} onClick={() => { setName(`${q} `); nameRef.current?.focus(); }}>{q}</button>
          ))}
        </div>
      )}
      <label className="check"><input type="checkbox" checked={bonus} onChange={e => setBonus(e.target.checked)} />Bonus marks (added on top of {internalMax})</label>
      {bonus ? (
        <Field label="Bonus marks you got"><input type="number" inputMode="decimal" step="any" value={earned} onChange={e => setEarned(e.target.value)} /></Field>
      ) : (
        <div className="split">
          <Field label="Marks you got" optional><input type="number" inputMode="decimal" step="any" value={earned} onChange={e => setEarned(e.target.value)} placeholder="Not graded" /></Field>
          <Field label="Out of"><input type="number" inputMode="decimal" step="any" value={outOf} onChange={e => setOutOf(e.target.value)} /></Field>
        </div>
      )}
      <details className="group" style={{ marginBottom: 14 }} open={!!item && (item.worth !== undefined || !item.counted || !!item.date || !!item.note)}>
        <summary>More options</summary>
        <div className="details-body">
          {!bonus && (
            <Field label="Counts as (internal marks)" optional>
              <input type="number" inputMode="decimal" step="any" value={worth} onChange={e => setWorth(e.target.value)} placeholder={outOf || 'Same as out of'} />
            </Field>
          )}
          <label className="check"><input type="checkbox" checked={counted} onChange={e => setCounted(e.target.checked)} />Count this in my total</label>
          <div className="split">
            <Field label="Date" optional><input type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
            <Field label="Note" optional><input type="text" value={note} onChange={e => setNote(e.target.value)} maxLength={100} /></Field>
          </div>
        </div>
      </details>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="sheet-actions">
        {onDelete && <button type="button" className="btn danger" onClick={onDelete}>Delete</button>}
        <span className="grow" />
        {!item && <button type="button" className="btn" onClick={addAnother}>Save & add another</button>}
        <button type="submit" className="btn primary">{item ? 'Save' : 'Add'}</button>
      </div>
    </form>
  );
}

// ---------- semester ----------
export function TermForm({ term, onSave, onDelete }: { term?: Term; onSave: (name: string) => void; onDelete?: () => void }) {
  const [name, setName] = useState(term?.name ?? '');
  function submit(e: FormEvent) { e.preventDefault(); if (name.trim()) onSave(name.trim()); }
  return (
    <form onSubmit={submit}>
      <Field label="Semester name"><input type="text" autoFocus value={name} onChange={e => setName(e.target.value)} maxLength={60} placeholder="e.g. Fall 2026" /></Field>
      <Actions submitLabel={term ? 'Save' : 'Add semester'} onDelete={onDelete} deleteLabel="Delete semester" />
    </form>
  );
}

// ---------- calendar event ----------
export type EventValues = Omit<CalendarEvent, 'id'>;
export function EventForm({ event, defaultDate, onSave, onDelete }: { event?: CalendarEvent; defaultDate: string; onSave: (values: EventValues) => void; onDelete?: () => void }) {
  const [title, setTitle] = useState(event?.title ?? '');
  const [date, setDate] = useState(event?.date ?? defaultDate);
  const [time, setTime] = useState(event?.time ?? '09:00');
  const [description, setDescription] = useState(event?.description ?? '');
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !date || !time) return;
    onSave({ title: title.trim(), date, time, description: description.trim() || undefined });
  }
  return (
    <form onSubmit={submit}>
      <Field label="Title"><input type="text" autoFocus value={title} onChange={e => setTitle(e.target.value)} maxLength={80} placeholder="e.g. SWE 301 quiz" /></Field>
      <div className="split">
        <Field label="Date"><input type="date" value={date} onChange={e => setDate(e.target.value)} required /></Field>
        <Field label="Time"><input type="time" value={time} onChange={e => setTime(e.target.value)} required /></Field>
      </div>
      <Field label="Details" optional><textarea rows={3} value={description} onChange={e => setDescription(e.target.value)} maxLength={180} /></Field>
      <Actions submitLabel={event ? 'Save' : 'Add event'} onDelete={onDelete} />
    </form>
  );
}

// ---------- task ----------
export type TaskValues = Pick<Task, 'title' | 'courseId' | 'due'>;
export function TaskForm({ task, courses, defaultCourseId, onSave, onDelete }: {
  task?: Task; courses: Course[]; defaultCourseId?: string; onSave: (values: TaskValues) => void; onDelete?: () => void;
}) {
  const [title, setTitle] = useState(task?.title ?? '');
  const [courseId, setCourseId] = useState(task ? task.courseId ?? '' : defaultCourseId ?? '');
  const [due, setDue] = useState(task?.due ?? '');
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({ title: title.trim(), courseId: courseId || undefined, due: due || undefined });
  }
  return (
    <form onSubmit={submit}>
      <Field label="Task"><input type="text" autoFocus value={title} onChange={e => setTitle(e.target.value)} maxLength={140} placeholder="e.g. Finish WSDL report" /></Field>
      <Field label="Subject" optional>
        <select value={courseId} onChange={e => setCourseId(e.target.value)}>
          <option value="">No subject</option>
          {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Due date" optional><input type="date" value={due} onChange={e => setDue(e.target.value)} /></Field>
      <Actions submitLabel={task ? 'Save' : 'Add task'} onDelete={onDelete} />
    </form>
  );
}
