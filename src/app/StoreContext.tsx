import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { openStore, type Store, DB_NAME } from '../store/db';

interface StoreCtx { store: Store; version: number; bump(): void; isSample: boolean }
const Ctx = createContext<StoreCtx | null>(null);

interface StoreProviderProps {
  children: ReactNode;
  dbName?: string;
}

export function StoreProvider({ children, dbName }: StoreProviderProps) {
  const [openedStore, setOpenedStore] = useState<{ store: Store; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const channel = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    setOpenedStore(null);
    let cancelled = false;
    let opened: Store | null = null;
    const target = dbName ?? DB_NAME;
    openStore(target).then(
      (s) => {
        if (cancelled) { s.close(); return; }
        opened = s;
        setOpenedStore({ store: s, name: target });
      },
      (e) => { if (!cancelled) setError(String(e?.message ?? e)); },
    );
    return () => { cancelled = true; opened?.close(); };
  }, [dbName]);

  useEffect(() => {
    const channelName = dbName ?? DB_NAME;
    const ch = new BroadcastChannel(channelName);
    channel.current = ch;
    ch.onmessage = (ev) => { if (ev.data === 'changed') setVersion((v) => v + 1); };
    return () => { ch.close(); channel.current = null; };
  }, [dbName]);

  const bump = useCallback(() => {
    setVersion((v) => v + 1);
    channel.current?.postMessage('changed');
  }, []);

  const target = dbName ?? DB_NAME;
  const isReady = openedStore !== null && openedStore.name === target;
  const isSample = openedStore?.name === 'paper-api-sample';

  const value = useMemo(
    () => (isReady ? { store: openedStore!.store, version, bump, isSample } : null),
    [isReady, openedStore, version, bump, isSample],
  );

  if (error) return <p role="alert" className="status-msg">Could not open the local database: {error}</p>;
  if (!value) return <p className="status-msg" role="status">Opening…</p>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): StoreCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore outside StoreProvider');
  return v;
}
