import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import type { RunnerState } from '../types';
import { api, errorMessage } from '../lib/api';

interface RunnerContextValue {
  state: RunnerState | null;
  connected: boolean;
  busy: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  refresh: () => Promise<RunnerState>;
  action: (path: string, method?: string, body?: unknown) => Promise<boolean>;
  perform: (operation: () => Promise<unknown>) => Promise<boolean>;
  disabled: boolean;
}

const RunnerContext = createContext<RunnerContextValue | null>(null);

export function RunnerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<RunnerState | null>(null);
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const mounted = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const result = await api<RunnerState>('/api/state');
      if (mounted.current) {
        setState(result);
        setConnected(true);
      }
      return result;
    } catch (error) {
      if (mounted.current) setConnected(false);
      throw error;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        if (!lock.current) await refresh();
      } catch (error) {
        if (active) setError(errorMessage(error));
      } finally {
        if (active) timer = setTimeout(poll, 1500);
      }
    }
    poll();
    return () => {
      active = false;
      mounted.current = false;
      clearTimeout(timer);
    };
  }, [refresh]);

  const perform = useCallback(async (operation: () => Promise<unknown>) => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError('');
    let saved = false;
    try {
      await operation();
      saved = true;
      await refresh();
      return true;
    } catch (error) {
      setError(`${saved ? 'Action completed, but refreshing failed. Do not repeat the action blindly. ' : ''}${errorMessage(error)}`);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, [refresh]);

  const action = useCallback((path: string, method = 'POST', body?: unknown) =>
    perform(() => api(path, { method, body })), [perform]);

  return (
    <RunnerContext.Provider value={{
      state, connected, busy, error, setError, refresh, action, perform,
      disabled: busy || !connected || !state || state.running,
    }}>
      {children}
    </RunnerContext.Provider>
  );
}

export function useRunner() {
  const context = useContext(RunnerContext);
  if (!context) throw new Error('useRunner must be used inside RunnerProvider.');
  return context;
}
