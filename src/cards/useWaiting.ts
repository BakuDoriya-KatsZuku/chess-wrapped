import { useEffect, useState } from 'react';

/** Longest a card waits for background work before it shows its fallback. */
export const WAIT_MS = 15000;

/** True while `waiting` holds and the wait has lasted less than WAIT_MS. */
export function useWaiting(waiting: boolean, ms = WAIT_MS): boolean {
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const t = window.setTimeout(() => setGaveUp(true), ms);
    return () => window.clearTimeout(t);
  }, [waiting, ms]);
  return waiting && !gaveUp;
}
