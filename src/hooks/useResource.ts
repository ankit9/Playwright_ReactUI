import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from '../lib/api';

export function useResource<T>(path: string, interval = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const sequence = useRef({ value: 0 }).current;

  const reload = useCallback(async () => {
    const current = ++sequence.value;
    setLoading(true);
    try {
      const result = await api<T>(path);
      if (current === sequence.value) {
        setData(result);
        setError('');
      }
      return result;
    } catch (error) {
      if (current === sequence.value) setError(errorMessage(error));
      return null;
    } finally {
      if (current === sequence.value) setLoading(false);
    }
  }, [path, sequence]);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    setData(null);
    setError('');
    async function load() {
      await reload();
      if (active && interval) timer = setTimeout(load, interval);
    }
    load();
    return () => {
      active = false;
      ++sequence.value;
      clearTimeout(timer);
    };
  }, [reload, interval, sequence]);

  return { data, error, loading, reload };
}
