import { useState, type FormEvent } from 'react';
import type { Api } from '@/lib/api';
import type { Task } from '@/lib/grade-calculations';
import { courseColor } from '@/lib/appearance';
import { dueLabel, todayKey } from '@/lib/dates';
import { uid } from '@/lib/store';
import { Icon } from '@/components/icon';

export function TasksPage({ api }: { api: Api }) {
  const { store } = api;
  const [filter, setFilter] = useState<string>('all'); // 'all' | 'none' | courseId
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState('');
  const [due, setDue] = useState('');
  const currentTermId = store.terms.find(t => t.isCurrent)?.id;
  const course = (id?: string) => store.courses.find(c => c.id === id);
  const chipCourses = store.courses.filter(c => !c.archived && (c.termId === currentTermId || store.tasks.some(t => t.courseId === c.id)));
  const activeFilter = filter === 'all' || filter === 'none' || chipCourses.some(c => c.id === filter) ? filter : 'all';
  const today = todayKey();

  const scoped = store.tasks.filter(t => activeFilter === 'all' || (activeFilter === 'none' ? !t.courseId : t.courseId === activeFilter));
  const open = scoped.filter(t => !t.done).sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.createdAt - b.createdAt);
  const done = scoped.filter(t => t.done).sort((a, b) => b.createdAt - a.createdAt);
  const groups = [
    { key: 'overdue', label: 'Overdue', bad: true, tasks: open.filter(t => t.due && t.due < today) },
    { key: 'today', label: 'Today', bad: false, tasks: open.filter(t => t.due === today) },
    { key: 'upcoming', label: 'Upcoming', bad: false, tasks: open.filter(t => t.due && t.due > today) },
    { key: 'nodate', label: 'No date', bad: false, tasks: open.filter(t => !t.due) },
  ].filter(g => g.tasks.length);
  const openCount = (pred: (t: Task) => boolean) => store.tasks.filter(t => !t.done && pred(t)).length;

  const toggle = (task: Task) => api.commit(st => ({ ...st, tasks: st.tasks.map(t => (t.id === task.id ? { ...t, done: !t.done } : t)) }));
  const clearDone = () => {
    if (!window.confirm(`Remove ${done.length} finished ${done.length === 1 ? 'task' : 'tasks'}?`)) return;
    const ids = new Set(done.map(t => t.id));
    api.commit(st => ({ ...st, tasks: st.tasks.filter(t => !ids.has(t.id)) }), 'Finished tasks removed');
  };
  function add(e: FormEvent) {
    e.preventDefault();
    const text = title.trim();
    if (!text) return;
    const subject = courseId || (chipCourses.some(c => c.id === activeFilter) ? activeFilter : '');
    api.commit(st => ({ ...st, tasks: [...st.tasks, { id: uid(), title: text, courseId: subject || undefined, due: due || undefined, done: false, createdAt: Date.now() }] }), 'Task added');
    setTitle('');
    setDue('');
  }

  const row = (task: Task) => {
    const label = task.due ? dueLabel(task.due) : null;
    const c = course(task.courseId);
    return (
      <div className={`row ${task.done ? 'dim' : ''}`} key={task.id}>
        <input type="checkbox" checked={task.done} onChange={() => toggle(task)} disabled={!api.canWrite} aria-label={`Mark ${task.title} as done`} />
        <button className="row-main" onClick={() => api.open({ kind: 'task', task })}>
          <span className="row-title">{task.title}</span>
          {(c || label) && (
            <span className="task-sub">
              {c && activeFilter === 'all' && <span className="subj"><i className="dot" style={{ background: courseColor(c, store.courses) }} />{c.name}</span>}
              {label && <span className={label.overdue && !task.done ? 'late' : ''}>{label.text}</span>}
            </span>
          )}
        </button>
      </div>
    );
  };

  return (
    <main>
      <form className="card quick-add" onSubmit={add}>
        <div className="quick-add-main">
          <input type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="Add a task" aria-label="New task" maxLength={140} disabled={!api.canWrite} />
          <button type="submit" className="btn primary" style={{ padding: 0, width: 46 }} aria-label="Add task" disabled={!api.canWrite || !title.trim()}><Icon name="plus" /></button>
        </div>
        <div className="quick-add-opts">
          <select aria-label="Subject" value={courseId} onChange={e => setCourseId(e.target.value)}>
            <option value="">{chipCourses.some(c => c.id === activeFilter) ? 'This subject' : 'No subject'}</option>
            {chipCourses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input type="date" aria-label="Due date" value={due} onChange={e => setDue(e.target.value)} />
        </div>
      </form>

      <div className="chips" role="group" aria-label="Filter by subject" style={{ marginTop: 14 }}>
        <button className="chip" aria-pressed={activeFilter === 'all'} onClick={() => setFilter('all')}>All {openCount(() => true)}</button>
        {chipCourses.map(c => <button key={c.id} className="chip" aria-pressed={activeFilter === c.id} onClick={() => setFilter(c.id)}>{c.name} {openCount(t => t.courseId === c.id)}</button>)}
        {(openCount(t => !t.courseId) > 0 || activeFilter === 'none') && <button className="chip" aria-pressed={activeFilter === 'none'} onClick={() => setFilter('none')}>No subject {openCount(t => !t.courseId)}</button>}
      </div>

      {groups.length ? groups.map(g => (
        <section key={g.key}>
          <div className={`section-title ${g.bad ? 'bad' : ''}`}><span>{g.label}</span></div>
          <div className="group">{g.tasks.map(row)}</div>
        </section>
      )) : <div className="card empty"><p style={{ margin: 0 }}>{store.tasks.length ? 'All done here.' : 'No tasks yet.'}</p></div>}

      {done.length > 0 && (
        <>
          <div className="section-title"><span>Done {done.length}</span><button className="btn small" onClick={clearDone} disabled={!api.canWrite}>Remove finished</button></div>
          <div className="group">{done.map(row)}</div>
        </>
      )}
    </main>
  );
}
