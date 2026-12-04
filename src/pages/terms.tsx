import type { Api } from '@/lib/api';
import { Icon } from '@/components/icon';

export function TermsPage({ api }: { api: Api }) {
  const { store } = api;
  const makeCurrent = (id: string) => api.commit(st => ({ ...st, terms: st.terms.map(t => ({ ...t, isCurrent: t.id === id })) }), 'Current semester changed');
  if (!store.terms.length) {
    return (
      <main>
        <div className="card empty"><p>No semesters yet.</p><button className="btn primary" onClick={() => api.open({ kind: 'term' })} disabled={!api.canWrite}><Icon name="plus" size={16} />Add semester</button></div>
      </main>
    );
  }
  return (
    <main>
      <div className="group">
        {store.terms.map(term => {
          const count = store.courses.filter(c => c.termId === term.id).length;
          return (
            <div className="row" key={term.id}>
              <button className="row-main" onClick={() => { api.setViewTermId(term.id); api.go('/'); }}>
                <span className="row-title">{term.name} {term.isCurrent && <span className="tag">Current</span>}</span>
                <span className="row-sub">{count} {count === 1 ? 'course' : 'courses'}</span>
              </button>
              {!term.isCurrent && <button className="btn small" onClick={() => makeCurrent(term.id)} disabled={!api.canWrite}>Make current</button>}
              <button className="icon-btn" onClick={() => api.open({ kind: 'term', term })} aria-label={`Edit ${term.name}`} disabled={!api.canWrite}><Icon name="edit" size={18} /></button>
            </div>
          );
        })}
      </div>
    </main>
  );
}
