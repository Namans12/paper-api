import { useEffect, useRef, useState } from 'react';
import { STATUSES, STATUS_LABEL, type Bin, type Status } from '../domain/types';
import { useStore } from './StoreContext';
import { Icon, sourceWords, when } from './ui';

type Tab = 'desk' | 'sheets' | 'import';

const STEPS = [
  { icon: Icon.Printer, title: 'Issue & print', text: 'A sheet snapshots every bin and its revision at print time.' },
  { icon: Icon.Pen, title: 'Mark with a pen', text: 'Volunteers tick one box per bin. No app, no login.' },
  { icon: Icon.Camera, title: 'Photograph it', text: 'The browser reads the marks. Unclear rows are flagged, never guessed.' },
  { icon: Icon.Check, title: 'Review & apply', text: 'Conflicts with desk edits go to a person. One receipt per sheet.' },
];

function splitLabel(label: string): { num: string; name: string } {
  const m = /^(Bin \d+)\s*·\s*(.+)$/.exec(label);
  return m ? { num: m[1], name: m[2] } : { num: '', name: label };
}

export function DeskPanel({ onNavigate, onTrySample, sampleLoading }: { onNavigate?: (t: Tab) => void; onTrySample?: () => void; sampleLoading?: boolean }) {
  const { store, version, bump } = useStore();
  const [bins, setBins] = useState<Bin[]>([]);
  const [flash, setFlash] = useState<string | null>(null);
  const timer = useRef<number>();

  useEffect(() => {
    let live = true;
    store.listBins().then((b) => { if (live) setBins(b); });
    return () => { live = false; };
  }, [store, version]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const change = async (bin: Bin, status: Status) => {
    await store.setBinStatus(bin.id, status);
    setFlash(bin.id);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFlash(null), 1200);
    bump();
  };

  return (
    <div className="stack">
      <section className="card hero" aria-labelledby="hero-h">
        <p className="eyebrow">How it works</p>
        <h2 id="hero-h">Paper stocktakes that never silently overwrite the live record.</h2>
        <p className="lede">
          Print a sheet, let volunteers mark it with a pen, photograph it, and merge the marks back. If the desk
          changed a bin while the paper was out, a person decides.
        </p>
        <ol className="steps">
          {STEPS.map((s) => (
            <li key={s.title}>
              <span className="step-icon"><s.icon size={18} /></span>
              <strong>{s.title}</strong>
              <span>{s.text}</span>
            </li>
          ))}
        </ol>
        {onNavigate && (
          <div className="hero-cta">
            <button type="button" className="primary" onClick={() => onNavigate('sheets')}>
              Start with a sheet <Icon.Arrow size={16} />
            </button>
            {onTrySample && (
              <button type="button" onClick={onTrySample} disabled={sampleLoading}>
                {sampleLoading ? 'Setting up…' : 'Try a sample sheet'}
              </button>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby="desk-h" className="section-gap">
        <div className="panel-head">
          <div>
            <h2 id="desk-h">Desk record</h2>
            <p className="lede">
              The live status of each bin. Change one here to play the desk editing a bin while a sheet is out
              being marked. That is what creates a conflict.
            </p>
          </div>
        </div>
        <div className="card table-card">
          <table className="rtable">
            <thead>
              <tr><th>Bin</th><th>Status</th><th>Revision</th><th>Last change</th><th>Updated</th></tr>
            </thead>
            <tbody>
              {bins.map((b) => {
                const { num, name } = splitLabel(b.label);
                return (
                  <tr key={b.id} className={flash === b.id ? 'flash' : undefined}>
                    <td className="cell-title"><span className="bin-num">{num}</span><span className="bin-name">{name}</span></td>
                    <td data-label="Status">
                      <select
                        className={`status-select st-${b.status}`}
                        aria-label={`Status of ${b.label}`}
                        value={b.status}
                        onChange={(e) => change(b, e.target.value as Status)}
                      >
                        {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                      </select>
                    </td>
                    <td data-label="Revision"><span className="rev">r{b.rev}</span></td>
                    <td data-label="Last change"><span>{sourceWords(b.source)}</span></td>
                    <td data-label="Updated" className="muted hide-sm">{when(b.updatedAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
