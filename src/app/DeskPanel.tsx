import { useEffect, useRef, useState } from 'react';
import { STATUSES, STATUS_LABEL, type Bin, type Status } from '../domain/types';
import { useStore } from './StoreContext';
import { Icon, sourceWords, when } from './ui';

type Tab = 'desk' | 'sheets' | 'import';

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
      <section className="card hero" aria-labelledby="hero-h" data-reveal="">
        <div className="hero-text">
          <p className="eyebrow">How it works</p>
          <h2 id="hero-h">Print a sheet, mark it with a pen, photograph it.</h2>
          <p className="lede">
            Marks merge back into the desk record. If the desk changed a bin while the paper was out, a person
            decides. <a href="#/welcome">More about Paper API</a>
          </p>
        </div>
        {onNavigate && (
          <div className="hero-cta">
            <button type="button" className="primary" onClick={() => onNavigate('sheets')}>
              Start with a sheet <Icon.Arrow size={16} />
            </button>
            {onTrySample && (sampleLoading
              ? (
                <span className="setup-status" role="status" aria-live="polite">
                  <span className="spinner sm" aria-hidden="true" />Setting up the sample sheet…
                </span>
              )
              : <button type="button" onClick={onTrySample}>Try a sample sheet</button>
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
        <div className="card table-card" data-reveal="">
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
                      <span className={`select-wrap st-${b.status}`}>
                        <select
                          className={`status-select st-${b.status}`}
                          aria-label={`Status of ${b.label}`}
                          value={b.status}
                          onChange={(e) => change(b, e.target.value as Status)}
                        >
                          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                        </select>
                        <Icon.Chevron size={14} />
                      </span>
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
