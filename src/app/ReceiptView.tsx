import type { Outcome, Receipt } from '../domain/types';
import { FixtureTag, Icon, ReadingChip, StatusChip, when } from './ui';

const OUTCOME: Record<Outcome, { words: string; chip: string }> = {
  applied: { words: 'Applied', chip: 'chip-info' },
  'kept-desk': { words: 'Kept desk', chip: 'chip-neutral' },
  deferred: { words: 'Deferred for recheck', chip: 'chip-warn' },
  agreement: { words: 'Agrees', chip: 'chip-ok' },
  'no-observation': { words: 'No observation', chip: 'chip-neutral' },
};

export function ReceiptView({ receipt, fixture, already }: { receipt: Receipt; fixture?: boolean; already?: boolean }) {
  const n = receipt.appliedCount;
  return (
    <div className="receipt-wrap">
      {already && (
        <p role="status" className="banner banner-info" style={{ width: '100%', maxWidth: '58rem', marginBottom: '1rem' }}>
          <Icon.Info size={18} /><span>Already applied — this is the original receipt. Nothing was changed again.</span>
        </p>
      )}
      <section aria-labelledby="receipt-h" className="receipt">
        <div className="receipt-top">
          <div>
            <h2 id="receipt-h"><Icon.Receipt size={20} /> Receipt {fixture && <FixtureTag />}</h2>
            <div className="receipt-meta">
              <span>SHEET {receipt.sheetId}</span>
              <span>CONFIRMED {when(receipt.confirmedAt).toUpperCase()}</span>
            </div>
          </div>
          <div className="receipt-total">
            <div className="n">{n}</div>
            <div className="l">change{n === 1 ? '' : 's'} applied</div>
            <div style={{ marginTop: '.5rem' }}>
              <span className={`stamp${already ? ' already' : ''}`}><Icon.Check size={12} />{already ? 'On file' : 'Applied'}</span>
            </div>
          </div>
        </div>
        <table className="rtable receipt-table">
          <thead>
            <tr><th>Bin</th><th>Printed</th><th>Desk at review</th><th>Paper</th><th>Outcome</th><th>Final</th></tr>
          </thead>
          <tbody>
            {receipt.rows.map((r) => (
              <tr key={r.binId} className={r.outcome === 'applied' ? 'is-applied' : undefined}>
                <td className="cell-title bin-name">{r.label}</td>
                <td data-label="Printed"><StatusChip status={r.printed} size="sm" /></td>
                <td data-label="Desk at review"><StatusChip status={r.deskAtReview} size="sm" /></td>
                <td data-label="Paper">
                  <ReadingChip reading={r.corrected ?? r.observed} size="sm" />
                  {r.corrected && <span className="muted read-by"> read by reviewer</span>}
                </td>
                <td data-label="Outcome"><span className={`chip chip-sm ${OUTCOME[r.outcome].chip}`}>{OUTCOME[r.outcome].words}</span></td>
                <td data-label="Final"><StatusChip status={r.finalStatus} size="sm" /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="receipt-foot">One receipt per sheet · all changes applied in a single transaction</p>
      </section>
    </div>
  );
}
