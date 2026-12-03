import { useEffect, useState } from 'react';
import type { Complaint } from './types';
import { getError, getRows, init, isReady, subscribe } from './register';

export interface RegisterState {
  rows: Complaint[];
  error: string | null;
  loading: boolean;
}

/** Subscribe a component to the browser-side complaint register. */
export function useRegister(): RegisterState {
  const [state, setState] = useState<RegisterState>({
    rows: getRows(),
    error: getError(),
    loading: !isReady(),
  });

  useEffect(() => {
    const sync = () => setState({ rows: getRows(), error: getError(), loading: !isReady() });
    const unsubscribe = subscribe(sync);
    void init().then(sync);
    sync();
    return unsubscribe;
  }, []);

  return state;
}
