import { useEffect, useState, type CSSProperties } from 'react';
import type { Receipt, Sheet } from '../domain/types';
import { useStore } from './StoreContext';
import { FixtureMaker } from './FixtureMaker';
import { Icon, when } from './ui';

export function SheetsPanel({ hidePrint }: { hidePrint?: boolean }) {
  const { store, version, bump } = useStore();
  const [rows, setRows] = useState<Array<{ sheet: Sheet; receipt?: Receipt }>>([]);
  const [makingFor, setMakingFor] = useState<Sheet | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    store.listSheets().then((r) => {
      if (!live) return;
      setRows(r);
      setMakingFor((cur) => (cur && r.some((x) => x.sheet.id === cur.id) ? cur : null));
    });
    return () => { live = false; };
  }, [store, version]);

  const issue = async () => {
    setBusy(true);
    try { await store.issueSheet(); bump(); } finally { setBusy(false); }
  };

  const issueBtn = (
    <button type="button" className="primary" onClick={issue} disabled={busy}>
      <Icon.Plus size={16} /> Issue new sheet
    </button>
  );

  return (
    <section aria-labelledby="sheets-h">
      <div className="panel-head">
        <div>
          <h2 id="sheets-h">Sheets</h2>
          <p className="lede">
            Each sheet records what every bin looked like when it was issued. Print it, mark it by hand, photograph it,
            then import the photo. No printer or camera? Make a FIXTURE photo instead.
          </p>
        </div>
        {rows.length > 0 && issueBtn}
      </div>

      {rows.length === 0 ? (
        <div className="empty" data-reveal="">
          <span className="empty-icon"><Icon.Sheet size={26} /></span>
          <strong>No sheets yet</strong>
          <p>Issue a sheet to snapshot the desk record and print it.</p>
          <div className="actions">{issueBtn}</div>
        </div>
      ) : (
        <div className="sheet-grid">
          {rows.map(({ sheet, receipt }, i) => (
            <article key={sheet.id} className="card sheet-card" aria-label={`Sheet ${sheet.id}`}
              data-reveal="" style={{ '--d': Math.min(i, 4) } as CSSProperties}>
              <div>
                <div className="sheet-id">{sheet.id}</div>
                <div className="meta">
                  {receipt
                    ? <span className="chip chip-ok chip-sm"><Icon.Check size={13} />Applied</span>
                    : <span className="chip chip-info chip-sm">Open · awaiting photo</span>}
                  <span>Issued {when(sheet.issuedAt)}</span>
                </div>
              </div>
              <div className="meta">{sheet.rows.length} bins on this sheet</div>
              <div className="actions">
                {!hidePrint && (
                  <button type="button" className="sm" onClick={() => window.open(`#/print/${sheet.id}`, '_blank')}>
                    <Icon.Printer size={15} /> Print
                  </button>
                )}
                <button type="button" className="sm" onClick={() => setMakingFor(sheet)} aria-pressed={makingFor?.id === sheet.id}>
                  <Icon.Flask size={15} /> Make FIXTURE photo
                </button>
                {receipt && (
                  <a className="btn sm ghost" href={`#/receipt/${sheet.id}`}><Icon.Receipt size={15} /> Receipt</a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {makingFor && <FixtureMaker key={makingFor.id} sheet={makingFor} onClose={() => setMakingFor(null)} />}
    </section>
  );
}
