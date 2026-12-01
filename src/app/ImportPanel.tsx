import { useEffect, useRef, useState } from 'react';
import type { Receipt } from '../domain/types';
import { readSheet, type ReadFailure } from '../reader/read';
import { fileToRGBA } from './canvas';
import { safeDecode } from './hash';
import type { PendingImport } from './ImportContext';
import { isFixtureFileName } from './review-model';
import { ReceiptView } from './ReceiptView';
import { ReviewScreen, type ReviewInput } from './ReviewScreen';
import { useStore } from './StoreContext';
import type { RGBA } from '../sheet/raster';
import { Icon } from './ui';

const FAIL_COPY: Record<ReadFailure, string> = {
  'no-qr': 'Couldn’t find the sheet’s QR code — retake with the whole page in frame.',
  'bad-payload': 'This QR code isn’t from a Paper API stocktake sheet.',
  'no-alignment': 'Couldn’t find all four corner squares — retake with the whole page in frame.',
  'alignment-mismatch': 'The sheet looks bent or partly hidden — flatten it and retake the photo.',
};

type Phase =
  | { kind: 'idle' }
  | { kind: 'reading' }
  | { kind: 'failed'; message: string }
  | { kind: 'review'; input: ReviewInput; key: number }
  | { kind: 'receipt'; receipt: Receipt; already: boolean; fixture: boolean };

/** `sheetId` is null when the hash held a malformed escape: treat it as "no receipt". */
export function ReceiptRoute({ sheetId }: { sheetId: string | null }) {
  const { store } = useStore();
  const [receipt, setReceipt] = useState<Receipt | null | undefined>(sheetId === null ? null : undefined);
  useEffect(() => {
    let live = true;
    if (sheetId === null) { setReceipt(null); return; }
    setReceipt(undefined);
    store.getReceipt(sheetId).then((r) => { if (live) setReceipt(r ?? null); });
    return () => { live = false; };
  }, [store, sheetId]);
  if (receipt === undefined) return <div className="card reading" role="status"><span className="spinner" aria-hidden="true" />Loading receipt…</div>;
  if (receipt === null) return <p role="alert" className="banner banner-danger"><Icon.Alert size={18} /><span>No receipt for this sheet in this browser.</span></p>;
  return <ReceiptView receipt={receipt} />;
}

export function ImportPanel({ pending, receiptId }: { pending: PendingImport | null; receiptId?: string }) {
  const { store } = useStore();
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const token = useRef(0);
  const seen = useRef<number | null>(null);

  const run = async (img: RGBA, fixture: boolean) => {
    const mine = ++token.current;
    const current = () => mine === token.current;
    setPhase({ kind: 'reading' });
    try {
      await new Promise((r) => setTimeout(r, 30)); // let "Reading photo…" paint before the synchronous read
      const result = readSheet(img);
      if (!current()) return;
      if (!result.ok) { setPhase({ kind: 'failed', message: `${FAIL_COPY[result.reason]} No changes made.` }); return; }
      const readings = result.rows.map((r) => r.reading);
      const prep = await store.prepareReview(result.sheetId, readings);
      if (!current()) return;
      if (prep.kind === 'unknown-sheet') {
        setPhase({ kind: 'failed', message: 'This sheet wasn’t issued from this browser (or was reset). No changes made.' });
      } else if (prep.kind === 'receipt') {
        setPhase({ kind: 'receipt', receipt: prep.receipt, already: true, fixture });
      } else {
        setPhase({
          kind: 'review',
          key: mine,
          input: { sheetId: result.sheetId, rows: prep.rows, readings, image: result.image, H: result.H, fixture },
        });
      }
    } catch (e) {
      if (current()) setPhase({ kind: 'failed', message: `Couldn’t read this photo (${e instanceof Error ? e.message : String(e)}). No changes made.` });
    }
  };

  useEffect(() => {
    if (!pending || seen.current === pending.key) return;
    seen.current = pending.key;
    void run(pending.img, pending.source === 'fixture');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const mine = ++token.current;
    setPhase({ kind: 'reading' });
    try {
      const img = await fileToRGBA(file);
      if (mine !== token.current) return;
      await run(img, isFixtureFileName(file.name));
    } catch {
      token.current++;
      setPhase({ kind: 'failed', message: 'Couldn’t open that file as an image. No changes made.' });
    }
  };

  const [over, setOver] = useState(false);
  const compact = phase.kind === 'review' || phase.kind === 'receipt';

  return (
    <>
    {receiptId && <ReceiptRoute sheetId={safeDecode(receiptId)} />}
    <section aria-labelledby="import-h" hidden={!!receiptId}>
      <div className="panel-head">
        <div>
          <h2 id="import-h">Import &amp; review</h2>
          <p className="lede">
            Read a photo of a marked sheet. Import it in the same browser that issued the sheet: on a phone, open
            this page and take the photo here; on a laptop, send the photo over (AirDrop, email or cable).
          </p>
        </div>
      </div>
      <label
        className={`dropzone${over ? ' over' : ''}${compact ? ' compact' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void onFile(e.dataTransfer.files?.[0]); }}
      >
        <span className="dz-icon"><Icon.Camera size={compact ? 20 : 26} /></span>
        <span>
          <strong>{compact ? 'Import another photo' : 'Take or choose a photo of a marked sheet'}</strong>
          {!compact && <span className="muted" style={{ display: 'block', marginTop: '.25rem' }}>Drop a JPEG or PNG here, or tap to open the camera. The whole page and all four corner squares must be in frame.</span>}
        </span>
        <input type="file" accept="image/*" capture="environment" aria-label="Photo of a marked sheet" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {phase.kind === 'idle' && (
        <p className="muted" style={{ marginTop: '.85rem', fontSize: '.88rem' }}>
          No photo yet? Make a FIXTURE photo from any sheet on the Sheets tab. It goes through the same reader.
        </p>
      )}
      {phase.kind === 'reading' && (
        <div className="card reading" role="status"><span className="spinner" aria-hidden="true" />Reading photo: finding the corners, the QR code and every box…</div>
      )}
      {phase.kind === 'failed' && (
        <p role="alert" className="banner banner-danger" style={{ marginTop: '1rem' }}><Icon.Alert size={18} /><span>{phase.message}</span></p>
      )}
      {phase.kind === 'review' && (
        <ReviewScreen
          key={phase.key}
          input={phase.input}
          onReceipt={(receipt, already) => setPhase({ kind: 'receipt', receipt, already, fixture: phase.input.fixture })}
        />
      )}
      {phase.kind === 'receipt' && <ReceiptView receipt={phase.receipt} already={phase.already} fixture={phase.fixture} />}
    </section>
    </>
  );
}
