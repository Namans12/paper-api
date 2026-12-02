import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { STATUSES, STATUS_LABEL, type Receipt, type Reading } from '../domain/types';
import type { ReviewRow } from '../store/db';
import type { RGBA } from '../sheet/raster';
import { renderCrop } from '../reader/read';
import { rowRect } from '../sheet/layout';
import { rgbaToCanvas } from './canvas';
import { useStore } from './StoreContext';
import {
  boxCenterFractions, canConfirm, decide, initReview, readingWords, refreshAfterStale, rowView, sortedRows, toConfirmRequest,
  type Badge, type ReviewRowState, type ReviewState,
} from './review-model';
import { FixtureTag, Icon, ReadingChip, StatusChip } from './ui';

export interface ReviewInput {
  sheetId: string;
  rows: ReviewRow[];
  readings: Reading[];
  image: RGBA;
  H: number[];
  fixture: boolean;
}

const SHORT: Record<string, string> = { ready: 'Ready', 'needs-inspection': 'Needs', unavailable: 'Unavail.' };

function Crop({ canvas, label, fixture }: { canvas: HTMLCanvasElement; label: string; fixture: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    host.current?.replaceChildren(canvas);
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', label);
  }, [canvas, label]);
  const centers = boxCenterFractions();
  return (
    <div className="crop">
      <div className="crop-cols" aria-hidden="true">
        {STATUSES.map((st, i) => (
          <span key={st} title={STATUS_LABEL[st]} style={{ left: `${centers[i] * 100}%` }}>{SHORT[st]}</span>
        ))}
      </div>
      <div className="crop-frame" ref={host} />
      <div className="crop-foot">
        <span>{fixture ? 'Synthetic photo of this row' : 'From your photo'}</span>
        {fixture && <FixtureTag />}
      </div>
    </div>
  );
}

const BADGE_CHIP: Record<Badge, string> = {
  Conflict: 'chip-danger', 'Check mark': 'chip-warn', 'Clean edit': 'chip-info', Applied: 'chip-info',
  Unchanged: 'chip-neutral', Agrees: 'chip-ok', Deferred: 'chip-warn', 'Kept desk': 'chip-neutral',
};

const SUMMARY: Record<Badge, string> = {
  Conflict: 'conflict', 'Check mark': 'to check', 'Clean edit': 'clean edit', Applied: 'accepted',
  Unchanged: 'unchanged', Agrees: 'agreeing', Deferred: 'deferred', 'Kept desk': 'kept desk',
};

function Card({ row, crop, fixture, busy, index, onDecide }: { row: ReviewRowState; crop: HTMLCanvasElement; fixture: boolean; busy: boolean; index: number; onDecide: (d: ReviewRowState['decision']) => void }) {
  const { resolution, badge } = rowView(row);
  const { decision, observed, input } = row;
  const needsReadingRow = observed.kind === 'double' || observed.kind === 'uncertain';
  const cls = resolution.cls;
  const open = resolution.state === 'unresolved';
  const deskChanged = input.deskRev !== input.printedRev;
  const choiceBtn = (choice: 'keep-desk' | 'accept-paper' | 'defer', text: string, pressed: boolean, extra = '') => (
    <button type="button" className={extra} disabled={busy} aria-pressed={pressed} onClick={() => onDecide({ ...decision, choice })}>{text}</button>
  );
  const readsAs = (r: Reading, text: string) => {
    const pressed = decision.reading?.kind === r.kind && (r.kind !== 'mark' || (decision.reading.kind === 'mark' && decision.reading.status === r.status));
    return <button key={text} type="button" disabled={busy} aria-pressed={pressed} onClick={() => onDecide({ reading: r })}>{text}</button>;
  };
  const hasActions = cls === 'conflict' || cls === 'clean-edit' || cls === 'needs-reading' || needsReadingRow;
  const { num, name } = (() => { const m = /^(Bin \d+)\s*·\s*(.+)$/.exec(row.label); return m ? { num: m[1], name: m[2] } : { num: '', name: row.label }; })();
  return (
    <article id={cardId(row.binId)} className={`card review-card cls-${cls}${open ? ' open' : ''}`} aria-label={row.label}
      data-reveal="" style={{ '--d': Math.min(index, 3) } as CSSProperties}>
      <div className="rc-head">
        <h3><span className="bin-num">{num}</span><span>{name}</span></h3>
        <span className={`chip ${BADGE_CHIP[badge]}`}>{open ? <Icon.Alert size={14} /> : <Icon.Check size={14} />}{badge}</span>
      </div>
      {row.staleNotice && <p role="alert" className="banner banner-warn" style={{ marginBottom: '.85rem' }}><Icon.Alert size={18} /><span>{row.staleNotice}</span></p>}
      <div className="rc-body">
        <Crop canvas={crop} fixture={fixture} label={`${fixture ? 'FIXTURE photo' : 'Photo'} of ${row.label} row`} />
        <dl className="compare">
          <div>
            <dt>Printed</dt>
            <dd><StatusChip status={input.printed} size="sm" /><span className="hint">on the sheet · r{input.printedRev}</span></dd>
          </div>
          <div>
            <dt>Desk now</dt>
            <dd>
              <StatusChip status={input.desk} size="sm" />
              <span className={`hint${deskChanged ? ' changed' : ''}`}>{deskChanged ? `changed since print · r${input.deskRev}` : `unchanged · r${input.deskRev}`}</span>
            </dd>
          </div>
          <div>
            <dt>Paper</dt>
            <dd>
              <ReadingChip reading={observed} />
              {decision.reading && <span className="corrected">You read it as: {readingWords(decision.reading)}</span>}
            </dd>
          </div>
        </dl>
      </div>
      {cls === 'conflict' && open && (
        <div className="explain danger">
          <Icon.Alert size={18} />
          <div>
            <strong>Desk and paper disagree</strong>
            <ol className="explain-trail">
              <li><span>Printed</span><b>{STATUS_LABEL[input.printed]}</b></li>
              <li><span>Desk changed it to</span><b>{STATUS_LABEL[input.desk]}</b></li>
              <li><span>Paper says</span><b>{readingWords(observed)}</b></li>
            </ol>
            <p>Choose which one is true, or defer it so someone checks the bin.</p>
          </div>
        </div>
      )}
      {needsReadingRow && !decision.reading && decision.choice !== 'defer' && (
        <div className="explain warn">
          <Icon.Alert size={18} />
          <div>
            <strong>{observed.kind === 'double' ? 'Two boxes are marked' : 'The mark is unclear'}</strong>
            <p>The reader won’t guess. Look at the photo and say what the volunteer meant, or defer it.</p>
          </div>
        </div>
      )}
      {hasActions && (
        <div className="decisions">
          <span className="label">Your decision</span>
          <div className="seg" role="group" aria-label={`Decision for ${row.label}`}>
            {needsReadingRow && (
              <>
                {STATUSES.map((s) => readsAs({ kind: 'mark', status: s }, `Reads as ${STATUS_LABEL[s]}`))}
                {readsAs({ kind: 'blank' }, 'Reads as Blank')}
              </>
            )}
            {cls === 'conflict' && (
              <>
                {choiceBtn('keep-desk', 'Keep desk', decision.choice === 'keep-desk')}
                {choiceBtn('accept-paper', 'Accept paper', decision.choice === 'accept-paper', 'accept')}
              </>
            )}
            {cls === 'clean-edit' && (
              <>
                {choiceBtn('accept-paper', 'Accept', decision.choice === undefined || decision.choice === 'accept-paper', 'accept')}
                {choiceBtn('keep-desk', 'Keep desk', decision.choice === 'keep-desk')}
              </>
            )}
            {(cls === 'conflict' || cls === 'clean-edit' || cls === 'needs-reading') &&
              choiceBtn('defer', 'Defer for recheck', decision.choice === 'defer')}
          </div>
        </div>
      )}
    </article>
  );
}

const cardId = (binId: string) => `rc-${binId}`;

/** Scrolls a review card into view and moves focus to its first decision button. */
function jumpTo(binId: string) {
  const el = document.getElementById(cardId(binId));
  if (!el) return;
  const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'center' });
  el.querySelector<HTMLButtonElement>('.seg button')?.focus({ preventScroll: true });
}

/** Sample mode only: a short, dismissible walkthrough of the bundled sheet. Ticks itself off as rows are decided. */
function SampleGuide({ rows, ready, onClose }: { rows: ReviewRowState[]; ready: boolean; onClose: () => void }) {
  const row = (n: number) => rows.find((r) => r.label.startsWith(`Bin ${n} `) || r.label.startsWith(`Bin ${n}·`));
  const decided = (n: number) => { const r = row(n); return !!r && rowView(r).resolution.state === 'resolved'; };
  const steps = [
    { done: decided(4), bin: row(4)?.binId, text: <>Decide the <b>Bin 4</b> conflict: the desk and the paper disagree.</> },
    { done: decided(6), bin: row(6)?.binId, text: <>Say what <b>Bin 6</b> means: two boxes are marked.</> },
    { done: false, bin: undefined, text: <>Press <b>Apply reviewed changes</b> to get the receipt.</> },
  ];
  const current = steps.findIndex((s) => !s.done);
  return (
    <aside className="guide" aria-labelledby="guide-h">
      <div className="guide-head">
        <span className="guide-icon" aria-hidden="true"><Icon.Sparkle size={16} /></span>
        <h3 id="guide-h">Try this</h3>
        <button type="button" className="ghost icon-btn" aria-label="Dismiss the guide" onClick={onClose}><Icon.Close size={16} /></button>
      </div>
      <ol className="guide-steps">
        {steps.map((s, i) => (
          <li key={i} className={s.done ? 'done' : i === current || (i === 2 && ready) ? 'current' : undefined}>
            <span className="guide-n" aria-hidden="true">{s.done ? <Icon.Check size={13} /> : i + 1}</span>
            <span>
              {s.text}
              {s.done && <span className="sr-only"> (done)</span>}
              {s.bin && !s.done && (
                <button type="button" className="link-btn" onClick={() => jumpTo(s.bin!)}>Show me <Icon.Arrow size={13} /></button>
              )}
            </span>
          </li>
        ))}
      </ol>
    </aside>
  );
}

export function ReviewScreen({ input, onReceipt }: { input: ReviewInput; onReceipt: (r: Receipt, already: boolean) => void }) {
  const { store, bump, isSample } = useStore();
  const [guideOpen, setGuideOpen] = useState(true);
  const [state, setState] = useState<ReviewState>(() => initReview(input.sheetId, input.rows, input.readings));
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const crops = useMemo(() => {
    const m = new Map<string, HTMLCanvasElement>();
    input.rows.forEach((r, i) => m.set(r.binId, rgbaToCanvas(renderCrop(input.image, input.H, rowRect(i)))));
    return m;
  }, [input]);

  const ordered = sortedRows(state);
  const needDecision = state.rows.filter((r) => rowView(r).resolution.state === 'unresolved').length;
  const ok = canConfirm(state);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await store.confirm(toConfirmRequest(state));
      switch (res.kind) {
        case 'committed': bump(); onReceipt(res.receipt, false); break;
        case 'already': onReceipt(res.receipt, true); break;
        case 'stale': {
          const p = await store.prepareReview(state.sheetId, state.rows.map((r) => r.observed));
          if (p.kind === 'receipt') { onReceipt(p.receipt, true); break; }
          if (p.kind !== 'review') { setError('This sheet is no longer available. No changes made.'); break; }
          setState((s) => refreshAfterStale(s, p.rows, res.binIds));
          const names = res.binIds.map((id) => state.rows.find((r) => r.binId === id)?.label ?? id);
          setBanner(`The desk changed while you were reviewing: ${names.join(', ')}. Review ${res.binIds.length === 1 ? 'it' : 'them'} again. No changes made.`);
          break;
        }
        case 'unresolved': {
          const names = res.binIds.map((id) => state.rows.find((r) => r.binId === id)?.label ?? id);
          setError(`Still needs a decision: ${names.join(', ')}. No changes made.`);
          break;
        }
        case 'unknown-sheet':
        case 'mismatch':
          setError('This sheet could not be confirmed here. No changes made.');
          break;
      }
    } catch (e) {
      setError(`Could not apply: ${e instanceof Error ? e.message : String(e)}. No changes made.`);
    } finally {
      setBusy(false);
    }
  };

  const total = state.rows.length;
  const firstOpen = ordered.find((r) => rowView(r).resolution.state === 'unresolved');
  const done = total - needDecision;
  const counts = state.rows.reduce<Record<string, number>>((acc, r) => {
    const b = rowView(r).badge;
    acc[b] = (acc[b] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <section aria-labelledby="review-h">
      <div className="review-head" data-reveal="">
        <div>
          <p className="eyebrow">Review before anything changes</p>
          <h2 id="review-h">Sheet <code>{input.sheetId}</code> {input.fixture && <FixtureTag />}</h2>
        </div>
        <div className="review-summary" aria-label="Row summary">
          {Object.entries(counts).map(([b, n]) => (
            <span key={b} className={`chip chip-sm ${BADGE_CHIP[b as Badge]}`}>{n} {SUMMARY[b as Badge]}</span>
          ))}
        </div>
      </div>
      {banner && <p role="alert" className="banner banner-warn" style={{ marginBottom: '1rem' }}><Icon.Alert size={18} /><span>{banner}</span></p>}
      {error && <p role="alert" className="banner banner-danger" style={{ marginBottom: '1rem' }}><Icon.Alert size={18} /><span>{error}</span></p>}
      {isSample && guideOpen && <SampleGuide rows={state.rows} ready={ok} onClose={() => setGuideOpen(false)} />}
      <div className="review-list">
        {ordered.map((r, i) => (
          <Card key={r.binId} index={i} row={r} crop={crops.get(r.binId)!} fixture={input.fixture} busy={busy} onDecide={(d) => { setBanner(null); setState((s) => decide(s, r.binId, d)); }} />
        ))}
      </div>
      <div className="confirm-bar">
        <div className="confirm-inner">
          <div className={`progress${ok ? ' done' : ''}`}>
            <span className="progress-text" aria-live="polite">
              {ok
                ? <><Icon.Check size={16} />All rows reviewed. Ready to apply.</>
                : <><span className="progress-count">{needDecision}</span>{`row${needDecision === 1 ? '' : 's'} need${needDecision === 1 ? 's' : ''} your decision`}</>}
            </span>
            <span className="progress-meta">
              <span className="progress-bar" aria-hidden="true"><span style={{ width: `${(done / total) * 100}%` }} /></span>
              <span className="progress-frac">{done}/{total} reviewed</span>
              {!ok && firstOpen && (
                <button type="button" className="link-btn" onClick={() => jumpTo(firstOpen.binId)}>Next <Icon.Arrow size={13} /></button>
              )}
            </span>
          </div>
          <button type="button" className="primary lg" disabled={!ok || busy} onClick={confirm}>
            {busy ? <><span className="spinner sm" aria-hidden="true" />Applying…</> : <>Apply reviewed changes <Icon.Check size={17} /></>}
          </button>
        </div>
      </div>
    </section>
  );
}
