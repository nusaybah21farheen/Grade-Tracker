import { useState } from 'react';
import type { Api } from '@/lib/api';
import { dateKey, longDate, todayKey } from '@/lib/dates';
import { Icon } from '@/components/icon';

export function CalendarPage({ api }: { api: Api }) {
  const { store } = api;
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState(todayKey);
  const today = todayKey();

  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });

  const eventsOn = (key: string) => store.events.filter(e => e.date === key).sort((a, b) => a.time.localeCompare(b.time));
  const tasksOn = (key: string) => store.tasks.filter(t => t.due === key);
  const dayEvents = eventsOn(selected);
  const dayTasks = tasksOn(selected);
  const courseName = (id?: string) => store.courses.find(c => c.id === id)?.name;
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const toggleTask = (id: string) => api.commit(st => ({ ...st, tasks: st.tasks.map(t => (t.id === id ? { ...t, done: !t.done } : t)) }));

  return (
    <main>
      <div className="card" style={{ overflow: 'hidden' }}>
        <div className="cal-head">
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Previous month"><Icon name="back" /></button>
          <h2>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Next month"><Icon name="next" /></button>
        </div>
        <div className="cal-grid" role="grid">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <div key={d} className="cal-wd">{d}</div>)}
          {days.map(d => {
            const key = dateKey(d);
            const ev = eventsOn(key).length;
            const tk = tasksOn(key).filter(t => !t.done).length;
            return (
              <button key={key} className={`cal-day ${d.getMonth() !== month.getMonth() ? 'out' : ''} ${key === today ? 'today' : ''} ${key === selected ? 'selected' : ''}`} onClick={() => setSelected(key)} aria-pressed={key === selected} aria-label={`${d.toDateString()}, ${ev} events, ${tk} tasks`}>
                <span className="cal-num">{d.getDate()}</span>
                <span className="cal-dots">{ev > 0 && <i />}{tk > 0 && <i className="task" />}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="section-title"><span>{longDate(selected)}</span><button className="btn small primary" onClick={() => api.open({ kind: 'event', date: selected })} disabled={!api.canWrite}><Icon name="plus" size={16} />Add</button></div>
      {dayEvents.length + dayTasks.length ? (
        <div className="group">
          {dayEvents.map(e => (
            <button className="row" key={e.id} onClick={() => api.open({ kind: 'event', event: e })}>
              <span className="time num">{e.time}</span>
              <span className="row-main"><span className="row-title">{e.title}</span>{e.description && <span className="row-sub">{e.description}</span>}</span>
            </button>
          ))}
          {dayTasks.map(t => (
            <div className={`row ${t.done ? 'dim' : ''}`} key={t.id}>
              <input type="checkbox" checked={t.done} onChange={() => toggleTask(t.id)} disabled={!api.canWrite} aria-label={`Mark ${t.title} as done`} />
              <button className="row-main" onClick={() => api.open({ kind: 'task', task: t })}>
                <span className="row-title">{t.title}</span>
                <span className="row-sub">Task{courseName(t.courseId) ? `, ${courseName(t.courseId)}` : ''}</span>
              </button>
            </div>
          ))}
        </div>
      ) : <div className="card empty"><p style={{ margin: 0 }}>Nothing on this day.</p></div>}
    </main>
  );
}
