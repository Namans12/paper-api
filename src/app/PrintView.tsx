import { useEffect, useState } from 'react';
import type { Sheet } from '../domain/types';
import { SheetSvg } from '../sheet/SheetSvg';
import { useStore } from './StoreContext';
import { Icon } from './ui';

export function PrintView({ sheetId }: { sheetId: string }) {
  const { store } = useStore();
  const [sheet, setSheet] = useState<Sheet | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    store.getSheet(sheetId).then((s) => { if (live) setSheet(s ?? null); });
    return () => { live = false; };
  }, [store, sheetId]);

  if (sheet === undefined) return <p className="status-msg" role="status">Loading sheet…</p>;
  if (sheet === null) return <p className="status-msg">Sheet not found in this browser.</p>;
  return (
    <div className="print-view">
      <style>{'@page { size: A4; margin: 0 }'}</style>
      <div className="no-print print-bar">
        <button type="button" className="primary" onClick={() => window.print()}><Icon.Printer size={16} /> Print sheet</button>
        <span className="muted">Sheet <code>{sheet.id}</code> · print on A4 at 100% scale (on Letter, use “Fit to page”), on plain white paper.</span>
      </div>
      <SheetSvg sheet={sheet} />
    </div>
  );
}
