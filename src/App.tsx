import { useCallback, useEffect, useMemo, useState } from 'react';
import { Icon, type IconName } from '@/components/icon';
import { CourseForm, EventForm, ItemForm, Sheet, TaskForm, TermForm, type CourseValues, type EventValues, type ItemValues, type TaskValues } from '@/components/forms';
import type { Api, SheetState } from '@/lib/api';
import type { Course, Item } from '@/lib/grade-calculations';
import { loadStore, persistStore, stashDamaged, uid, type SaveResult, type Store, type Term } from '@/lib/store';
import { todayKey } from '@/lib/dates';
import { CoursesPage, TermTitle } from '@/pages/courses';
import { applyAppearance, colorIndex, loadAppearance, nextColorIndex, type Appearance } from '@/lib/appearance';
import { CoursePage } from '@/pages/course';
import { TasksPage } from '@/pages/tasks';
import { CalendarPage } from '@/pages/calendar';
import { TermsPage } from '@/pages/terms';
import { SettingsPage } from '@/pages/settings';

function useHashPath(): [string, (path: string) => void] {
  const read = () => window.location.hash.replace(/^#/, '') || '/';
  const [path, setPath] = useState(read);
  useEffect(() => {
    const onChange = () => { setPath(read()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return [path, (next: string) => { window.location.hash = next; }];
}

const TABS: Array<{ path: string; label: string; icon: IconName }> = [
  { path: '/', label: 'Courses', icon: 'courses' },
  { path: '/tasks', label: 'Tasks', icon: 'tasks' },
  { path: '/calendar', label: 'Calendar', icon: 'calendar' },
  { path: '/terms', label: 'Semesters', icon: 'semesters' },
  { path: '/settings', label: 'Settings', icon: 'settings' },
];

function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export default function App() {
  const initial = useMemo(loadStore, []);
  const [store, setStore] = useState<Store>(initial.store);
  const [issue, setIssue] = useState(initial.issue);
  const [saveStatus, setSaveStatus] = useState<SaveResult | null>(null);
  const [storageProtected, setStorageProtected] = useState<boolean | null>(null);
  const [path, go] = useHashPath();
  const [viewTermId, setViewTermId] = useState(() => initial.store.terms.find(t => t.isCurrent)?.id ?? initial.store.terms[0]?.id ?? '');
  const [sheet, setSheet] = useState<SheetState>(null);
  const [toast, setToast] = useState('');
  const [appearance, setAppearance] = useState<Appearance>(loadAppearance);

  // Every change is written straight away and read back to confirm it stuck.
  useEffect(() => {
    if (issue) return;
    setSaveStatus(persistStore(store));
  }, [store, issue]);

  // Ask the browser not to clear this app's data when the phone runs low on space.
  useEffect(() => {
    (async () => {
      try {
        if (!navigator.storage?.persist) return;
        if (!(await navigator.storage.persisted())) await navigator.storage.persist();
        setStorageProtected(await navigator.storage.persisted());
      } catch { setStorageProtected(null); }
    })();
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    applyAppearance(appearance);
    if (appearance.mode !== 'auto') return undefined;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyAppearance(appearance);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, [appearance]);

  const canWrite = !issue;
  const commit = useCallback((change: (s: Store) => Store, message?: string) => {
    if (issue) return;
    setStore(prev => change(prev));
    if (message) setToast(message);
  }, [issue]);

  const replaceAll = useCallback((restored: Store) => {
    setStore(restored);
    setIssue(null);
    setViewTermId(restored.terms.find(t => t.isCurrent)?.id ?? restored.terms[0]?.id ?? '');
    setToast('Backup restored');
  }, []);

  const api: Api = {
    store, canWrite, commit, go, open: setSheet, viewTermId, setViewTermId, saveStatus, storageProtected, replaceAll, notify: setToast, appearance, setAppearance,
  };

  // ---------- actions used by the sheets ----------
  const close = () => setSheet(null);

  function saveCourse(values: CourseValues, existing?: Course) {
    if (existing) {
      commit(st => ({
        ...st,
        courses: st.courses.map(c => c.id === existing.id
          ? { ...c, ...values, target: values.gradeScale.some(g => g.letter === c.target) ? c.target : undefined,
              letterOverride: values.gradeScale.some(g => g.letter === c.letterOverride) ? c.letterOverride : undefined }
          : c),
      }), 'Course saved');
    } else {
      const termId = viewTermId || store.terms[0]?.id;
      if (!termId) return;
      commit(st => ({ ...st, courses: [...st.courses, { id: uid(), termId, archived: false, ...values }] }), 'Course added');
    }
    close();
  }
  function deleteCourse(course: Course) {
    if (!window.confirm(`Delete "${course.name}" and all its coursework? Tasks for it stay, without a subject. This cannot be undone.`)) return;
    commit(st => ({
      ...st,
      courses: st.courses.filter(c => c.id !== course.id),
      items: st.items.filter(i => i.courseId !== course.id),
      tasks: st.tasks.map(t => (t.courseId === course.id ? { ...t, courseId: undefined } : t)),
    }), 'Course deleted');
    close();
    go('/');
  }
  function saveItem(values: ItemValues, courseId: string, existing: Item | undefined, addAnother: boolean) {
    commit(st => ({
      ...st,
      items: existing ? st.items.map(i => (i.id === existing.id ? { ...i, ...values } : i)) : [...st.items, { id: uid(), courseId, ...values }],
    }), existing ? 'Saved' : 'Added');
    if (!addAnother) close();
  }
  function deleteItem(item: Item) {
    if (!window.confirm(`Delete "${item.name}"?`)) return;
    commit(st => ({ ...st, items: st.items.filter(i => i.id !== item.id) }), 'Deleted');
    close();
  }
  function saveTerm(name: string, existing?: Term) {
    if (existing) commit(st => ({ ...st, terms: st.terms.map(t => (t.id === existing.id ? { ...t, name } : t)) }), 'Semester saved');
    else {
      const term: Term = { id: uid(), name, isCurrent: store.terms.length === 0 };
      commit(st => ({ ...st, terms: [...st.terms, term] }), 'Semester added');
      setViewTermId(term.id);
    }
    close();
  }
  function deleteTerm(term: Term) {
    if (!window.confirm(`Delete "${term.name}" with all its courses and coursework? This cannot be undone.`)) return;
    const removed = new Set(store.courses.filter(c => c.termId === term.id).map(c => c.id));
    const remaining = store.terms.filter(t => t.id !== term.id).map(t => ({ ...t }));
    if (remaining.length && !remaining.some(t => t.isCurrent)) remaining[0].isCurrent = true;
    commit(st => ({
      ...st,
      terms: remaining,
      courses: st.courses.filter(c => c.termId !== term.id),
      items: st.items.filter(i => !removed.has(i.courseId)),
      tasks: st.tasks.map(t => (t.courseId && removed.has(t.courseId) ? { ...t, courseId: undefined } : t)),
    }), 'Semester deleted');
    setViewTermId(remaining.find(t => t.isCurrent)?.id ?? '');
    close();
  }
  function saveEvent(values: EventValues, existing?: { id: string }) {
    commit(st => ({
      ...st,
      events: existing ? st.events.map(e => (e.id === existing.id ? { ...e, ...values } : e)) : [...st.events, { id: uid(), ...values }],
    }), existing ? 'Event saved' : 'Event added');
    close();
  }
  function deleteEvent(id: string, title: string) {
    if (!window.confirm(`Delete "${title}"?`)) return;
    commit(st => ({ ...st, events: st.events.filter(e => e.id !== id) }), 'Event deleted');
    close();
  }
  function saveTask(values: TaskValues, existing?: { id: string }) {
    commit(st => ({
      ...st,
      tasks: existing ? st.tasks.map(t => (t.id === existing.id ? { ...t, ...values } : t)) : [...st.tasks, { id: uid(), done: false, createdAt: Date.now(), ...values }],
    }), existing ? 'Task saved' : 'Task added');
    close();
  }
  function deleteTask(id: string) {
    commit(st => ({ ...st, tasks: st.tasks.filter(t => t.id !== id) }), 'Task deleted');
    close();
  }

  // ---------- routing ----------
  const courseMatch = path.match(/^\/course\/([^/]+)$/);
  const activeCourse = courseMatch ? store.courses.find(c => c.id === courseMatch[1]) : undefined;
  const base = courseMatch ? '/' : TABS.some(t => t.path === path) ? path : '/';
  const title = courseMatch ? activeCourse?.name ?? 'Course' : TABS.find(t => t.path === base)?.label ?? 'Courses';
  useEffect(() => { document.title = `${title} - Grades`; }, [title]);

  let page;
  if (courseMatch) page = <CoursePage api={api} courseId={courseMatch[1]} />;
  else if (base === '/tasks') page = <TasksPage api={api} />;
  else if (base === '/calendar') page = <CalendarPage api={api} />;
  else if (base === '/terms') page = <TermsPage api={api} />;
  else if (base === '/settings') page = <SettingsPage api={api} />;
  else page = <CoursesPage api={api} />;

  // ---------- sheet ----------
  const currentCourses = store.courses.filter(c => !c.archived && store.terms.find(t => t.id === c.termId)?.isCurrent);
  let sheetView = null;
  if (sheet?.kind === 'course') {
    const existing = sheet.course;
    const viewed = store.terms.find(t => t.id === viewTermId);
    sheetView = (
      <Sheet title={existing ? 'Edit course' : 'Add course'} onClose={close}>
        <CourseForm course={existing} defaultColor={existing ? colorIndex(existing, store.courses) : nextColorIndex(store.courses.filter(c => c.termId === viewTermId))} defaultMode={viewed?.isCurrent === false ? 'totals' : 'items'} onSave={v => saveCourse(v, existing)} onDelete={existing ? () => deleteCourse(existing) : undefined} />
      </Sheet>
    );
  } else if (sheet?.kind === 'item') {
    const course = store.courses.find(c => c.id === sheet.courseId);
    const existing = sheet.item;
    if (course) sheetView = (
      <Sheet title={existing ? 'Edit coursework' : 'Add coursework'} onClose={close}>
        <ItemForm item={existing} internalMax={course.internalMax} onSave={(v, again) => saveItem(v, course.id, existing, again)} onDelete={existing ? () => deleteItem(existing) : undefined} />
      </Sheet>
    );
  } else if (sheet?.kind === 'term') {
    const existing = sheet.term;
    sheetView = (
      <Sheet title={existing ? 'Edit semester' : 'Add semester'} onClose={close}>
        <TermForm term={existing} onSave={name => saveTerm(name, existing)} onDelete={existing ? () => deleteTerm(existing) : undefined} />
      </Sheet>
    );
  } else if (sheet?.kind === 'event') {
    const existing = sheet.event;
    sheetView = (
      <Sheet title={existing ? 'Edit event' : 'Add event'} onClose={close}>
        <EventForm event={existing} defaultDate={sheet.date ?? todayKey()} onSave={v => saveEvent(v, existing)} onDelete={existing ? () => deleteEvent(existing.id, existing.title) : undefined} />
      </Sheet>
    );
  } else if (sheet?.kind === 'task') {
    const existing = sheet.task;
    const options = existing?.courseId && !currentCourses.some(c => c.id === existing.courseId)
      ? [...currentCourses, ...store.courses.filter(c => c.id === existing.courseId)] : currentCourses;
    sheetView = (
      <Sheet title={existing ? 'Edit task' : 'Add task'} onClose={close}>
        <TaskForm task={existing} courses={options} defaultCourseId={sheet.courseId} onSave={v => saveTask(v, existing)} onDelete={existing ? () => deleteTask(existing.id) : undefined} />
      </Sheet>
    );
  }

  const failed = saveStatus && !saveStatus.ok ? saveStatus : null;
  return (
    <div className="app">
      <header className="topbar">
        {courseMatch && <button className="icon-btn" onClick={() => go('/')} aria-label="Back to courses"><Icon name="back" /></button>}
        <h1 className={courseMatch ? 'compact' : undefined}>{base === '/' && !courseMatch ? <TermTitle api={api} /> : title}</h1>
        <div className="topbar-actions">
          {!courseMatch && base === '/' && store.terms.length > 0 && <button className="icon-btn accent" onClick={() => setSheet({ kind: 'course' })} disabled={!canWrite} aria-label="Add course"><Icon name="plus" /></button>}
          {!courseMatch && base === '/terms' && store.terms.length > 0 && <button className="icon-btn accent" onClick={() => setSheet({ kind: 'term' })} disabled={!canWrite} aria-label="Add semester"><Icon name="plus" /></button>}
          {activeCourse && <button className="icon-btn" onClick={() => setSheet({ kind: 'course', course: activeCourse })} disabled={!canWrite} aria-label="Edit course"><Icon name="edit" /></button>}
          {failed ? <span className="save-pill" role="status">Not saved</span>
            : saveStatus?.ok ? <span className="save-dot" role="status" aria-label={`Saved ${new Date(saveStatus.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`} /> : null}
        </div>
      </header>

      {issue && (
        <div className="notice bad" role="alert">
          <b>Editing is paused.</b> {issue.message}
          {issue.raw !== null && (
            <div>
              <button className="btn small" onClick={() => downloadText('grade-tracker-damaged-data.json', issue.raw ?? '')}>Download the damaged data</button>
              <button className="btn small danger" onClick={() => { if (window.confirm('Start with empty data? The damaged data stays stored under another name in this browser.')) { stashDamaged(issue.raw ?? ''); setIssue(null); } }}>Start fresh</button>
            </div>
          )}
        </div>
      )}
      {failed && !issue && (
        <div className="notice bad" role="alert">
          <b>Your latest changes are not being saved.</b> {failed.error}
          <div><button className="btn small" onClick={() => go('/settings')}>Save a backup file now</button></div>
        </div>
      )}

      {page}

      <nav className="tabbar" aria-label="Main">
        <div className="tabbar-inner">
          {TABS.map(tab => (
            <button key={tab.path} className={`tab ${base === tab.path ? 'active' : ''}`} onClick={() => go(tab.path)} aria-current={base === tab.path ? 'page' : undefined}>
              <Icon name={tab.icon} size={22} /><span>{tab.label}</span>
            </button>
          ))}
        </div>
      </nav>
      {sheetView}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
