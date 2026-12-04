import { useRef, useState, type FormEvent } from 'react';
import type { Api } from '@/lib/api';
import { DEFAULT_GRADE_POINTS, type GradePoints } from '@/lib/grade-calculations';
import { backupFileName, parseBackup } from '@/lib/store';
import { ACCENTS } from '@/lib/appearance';

const LETTERS = Object.keys(DEFAULT_GRADE_POINTS);

export function SettingsPage({ api }: { api: Api }) {
  const { store, saveStatus } = api;
  const fileInput = useRef<HTMLInputElement>(null);
  const [pasted, setPasted] = useState('');
  const [message, setMessage] = useState('');
  const json = () => JSON.stringify({ ...store, lastBackup: new Date().toISOString() }, null, 2);
  const markBackedUp = () => api.commit(st => ({ ...st, lastBackup: new Date().toISOString() }));

  async function saveBackup() {
    const text = json();
    const file = new File([text], backupFileName(), { type: 'application/json' });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Grade tracker backup' });
        markBackedUp();
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return; // closed the share sheet
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    markBackedUp();
  }

  async function copyBackup() {
    try { await navigator.clipboard.writeText(json()); markBackedUp(); setMessage('Backup copied. Paste it into Notes or a message to yourself.'); }
    catch { setMessage('Could not copy. Use "Save backup file" instead.'); }
  }

  function restore(text: string) {
    const restored = parseBackup(text);
    if (!restored) { setMessage('That is not a valid backup.'); return; }
    const summary = `${restored.terms.length} semesters, ${restored.courses.length} courses, ${restored.tasks.length} tasks`;
    if (!window.confirm(`Replace everything in the app with this backup (${summary})? Your current data will be overwritten.`)) return;
    api.replaceAll(restored);
    setMessage('Backup restored.');
    setPasted('');
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    file.text().then(restore, () => setMessage('Could not read that file.'));
    if (fileInput.current) fileInput.current.value = '';
  }

  function savePoints(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const points: GradePoints = {};
    for (const letter of LETTERS) {
      const value = Number(data.get(`p-${letter}`));
      if (!Number.isFinite(value) || value < 0 || value > 5) { setMessage(`Points for ${letter} must be between 0 and 5.`); return; }
      points[letter] = value;
    }
    api.commit(st => ({ ...st, gradePoints: points }), 'GPA points saved');
    setMessage('');
  }

  const lastBackup = store.lastBackup ? new Date(store.lastBackup).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Never';

  const saved = saveStatus?.ok === true;
  return (
    <main>
      <div className="section-title"><span>Data</span></div>
      <div className="group">
        <div className="row">
          <span className="row-main">Saved on this device</span>
          <span className="row-value" style={saveStatus && !saveStatus.ok ? { color: 'var(--bad)' } : undefined}>
            {saveStatus === null ? 'Checking' : saved ? `Yes, ${new Date(saveStatus.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}` : 'No'}
          </span>
        </div>
        <div className="row">
          <span className="row-main">Protected from clean-up</span>
          <span className="row-value">{api.storageProtected === null ? 'Unknown' : api.storageProtected ? 'Yes' : 'No'}</span>
        </div>
        <div className="row">
          <span className="row-main">Last backup</span>
          <span className="row-value">{lastBackup}</span>
        </div>
      </div>
      {saveStatus && !saveStatus.ok && <p className="error">{saveStatus.error}</p>}
      <div className="btn-row">
        <button className="btn primary" onClick={saveBackup}>Save backup file</button>
        <button className="btn" onClick={() => fileInput.current?.click()}>Restore from file</button>
        <button className="btn" onClick={copyBackup}>Copy as text</button>
      </div>
      <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={e => onFile(e.target.files?.[0])} />
      <details className="group" style={{ marginTop: 12 }}>
        <summary>Restore from pasted text</summary>
        <div className="details-body">
          <textarea rows={4} value={pasted} onChange={e => setPasted(e.target.value)} placeholder="Paste the backup text here" aria-label="Backup text" />
          <div className="btn-row"><button className="btn" onClick={() => restore(pasted)} disabled={!pasted.trim()}>Restore</button></div>
        </div>
      </details>
      {message && <p className="hint" role="status">{message}</p>}

      <div className="section-title"><span>Appearance</span></div>
      <div className="card" style={{ padding: 16 }}>
        <div className="swatches" role="group" aria-label="Accent color" style={{ justifyContent: 'space-between' }}>
          {ACCENTS.map(a => (
            <button key={a.id} type="button" className="swatch-label" onClick={() => api.setAppearance({ ...api.appearance, accent: a.id })} aria-pressed={api.appearance.accent === a.id} aria-label={a.name}>
              <span className="swatch" style={{ background: a.swatch, width: 38, height: 38 }} aria-hidden="true" data-on={api.appearance.accent === a.id} />
              {a.name}
            </button>
          ))}
        </div>
        <div className="segmented" style={{ marginTop: 16 }} role="group" aria-label="Theme">
          {(['auto', 'light', 'dark'] as const).map(m => (
            <button key={m} type="button" className="seg" style={{ flex: 1 }} aria-pressed={api.appearance.mode === m} onClick={() => api.setAppearance({ ...api.appearance, mode: m })}>{m === 'auto' ? 'Auto' : m === 'light' ? 'Light' : 'Dark'}</button>
          ))}
        </div>
      </div>

      <details className="group" style={{ marginTop: 20 }}>
        <summary>GPA points</summary>
        <form className="details-body" onSubmit={savePoints}>
          <div className="split">
            {LETTERS.map(letter => (
              <div className="field" key={letter}>
                <label>{letter}<input type="number" inputMode="decimal" step="0.1" min="0" max="5" name={`p-${letter}`} defaultValue={store.gradePoints[letter] ?? ''} required disabled={!api.canWrite} /></label>
              </div>
            ))}
          </div>
          <button className="btn primary" type="submit" disabled={!api.canWrite}>Save GPA points</button>
        </form>
      </details>
    </main>
  );
}
