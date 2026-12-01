import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DeskPanel } from './DeskPanel';
import { SheetsPanel } from './SheetsPanel';
import { PrintView } from './PrintView';
import { ImportContext, type PendingImport } from './ImportContext';
import { StoreProvider, useStore } from './StoreContext';
import { ImportPanel } from './ImportPanel';
import { Icon } from './ui';
import { safeDecode } from './hash';
import { Welcome, useWelcomeGate } from './Welcome';

type Tab = 'desk' | 'sheets' | 'import';
const TABS: Array<{ id: Tab; label: string; long?: string; icon: typeof Icon.Desk }> = [
  { id: 'desk', label: 'Desk', icon: Icon.Desk },
  { id: 'sheets', label: 'Sheets', icon: Icon.Sheet },
  { id: 'import', label: 'Import', long: ' & review', icon: Icon.Camera },
];

function useHash(): string {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash;
}

function Shell() {
  const { store, bump } = useStore();
  const hash = useHash();
  const [tab, setTab] = useState<Tab>('desk');
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const counter = useRef(0);

  const startImport = useCallback((img: PendingImport['img'], source: PendingImport['source']) => {
    if (window.location.hash.startsWith('#/receipt/')) window.location.hash = '';
    setPending({ img, source, key: ++counter.current });
    setTab('import');
  }, []);
  const importCtx = useMemo(() => ({ startImport }), [startImport]);

  const receiptId = /^#\/receipt\/(.+)$/.exec(hash)?.[1];
  const activeTab: Tab = receiptId ? 'import' : tab;

  const reset = async () => {
    if (!window.confirm('Reset clears all bins, sheets and receipts in this browser. Continue?')) return;
    await store.reset();
    setPending(null);
    setResetKey((k) => k + 1);
    if (window.location.hash.startsWith('#/receipt/')) window.location.hash = '';
    bump();
  };

  const go = (t: Tab) => { if (receiptId) window.location.hash = ''; setTab(t); window.scrollTo({ top: 0 }); };

  return (
    <ImportContext.Provider value={importCtx}>
      <header className="topbar">
        <div className="wrap topbar-inner">
          <a className="brand" href="#" onClick={(e) => { e.preventDefault(); go('desk'); }}>
            <span className="brand-mark"><Icon.Logo size={20} /></span>
            <span className="brand-text">
              <span className="brand-name">Paper API</span>
              <span className="brand-sub">Pen-and-paper stocktakes, merged safely</span>
            </span>
          </a>
          <a className="about-link" href="#/welcome" title="About Paper API" aria-label="About Paper API"><Icon.Ghost size={16} /><span>About</span></a>
          <nav className="tabs" role="tablist" aria-label="Sections">
            {TABS.map((t) => (
              <button key={t.id} role="tab" type="button" aria-selected={activeTab === t.id} onClick={() => go(t.id)}>
                <t.icon size={16} />
                <span>{t.label}{t.long && <span className="tab-label-long">{t.long}</span>}</span>
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main className="wrap">
        {activeTab === 'desk' && <DeskPanel onNavigate={go} />}
        {activeTab === 'sheets' && <SheetsPanel />}
        {/* Always mounted so an in-progress review survives tab switches. */}
        <div hidden={activeTab !== 'import'}><ImportPanel key={resetKey} pending={pending} receiptId={receiptId} /></div>
      </main>
      <footer className="wrap app-foot">
        <span className="privacy"><Icon.Lock size={15} />Everything stays in this browser (IndexedDB). No accounts, no server, no uploads.</span>
        <button type="button" className="sm danger-outline" onClick={reset}>Reset demo data</button>
      </footer>
    </ImportContext.Provider>
  );
}

export function App() {
  const hash = useHash();
  const print = /^#\/print\/(.+)$/.exec(hash);
  const printId = print ? safeDecode(print[1]) : null;
  const welcome = useWelcomeGate(hash);
  return (
    <StoreProvider>
      {print
        ? printId === null ? <p className="status-msg">Sheet not found in this browser.</p> : <PrintView sheetId={printId} />
        : welcome.show ? <Welcome onOpen={welcome.open} /> : <Shell />}
    </StoreProvider>
  );
}
