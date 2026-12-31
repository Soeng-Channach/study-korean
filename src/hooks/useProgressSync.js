import { useCallback, useEffect, useRef, useState } from 'react';
import { loadCloud } from '../context/AuthContext';
import { isEqual } from '../lib/mergeProgress';

const SAVE_DELAY = 15 * 1000; // At most one save per 15 seconds of study
const REFRESH_AFTER = 60 * 1000;

// Keeps the logged-in learner's progress saved to their account. The device
// copy stays the one the app works from, so studying never waits for this.
//
// `synced` is { base, rev }: the progress as last matched with the account.
// `onSynced(sent, saved)` gets the progress that was sent and what the account
// now holds. Status: 'off', 'saving', 'saved', 'waiting' (offline or failed,
// will retry) or 'update-needed'.
export function useProgressSync({ accountId, ready, state, synced, onSynced }) {
  const [status, setStatus] = useState('off');
  const latest = useRef({});
  latest.current = { accountId, ready, state, synced, onSynced };
  const running = useRef(null);
  const lastRun = useRef(0);

  // Resolves to true once the account holds everything on this device.
  const syncNow = useCallback(async () => {
    while (running.current) await running.current;
    const { accountId: id, ready: isReady, state: sent, synced: from } = latest.current;
    if (!id || !isReady) return false;
    if (!navigator.onLine) {
      setStatus('waiting');
      return false;
    }
    const run = (async () => {
      setStatus('saving');
      lastRun.current = Date.now();
      try {
        const cloud = await loadCloud();
        const saved = await cloud.saveProgress(id, { local: sent, base: from.base, rev: from.rev });
        if (latest.current.accountId !== id) return false;
        latest.current.onSynced(sent, saved);
        setStatus('saved');
        return true;
      } catch (error) {
        if (latest.current.accountId === id) setStatus(error?.code === 'update-needed' ? 'update-needed' : 'waiting');
        return false;
      }
    })();
    running.current = run;
    // Cleared before any waiting caller goes on.
    run.finally(() => {
      running.current = null;
    });
    return run;
  }, []);

  // First match after logging in or opening the app.
  useEffect(() => {
    if (!accountId) setStatus('off');
    else if (ready) syncNow();
  }, [accountId, ready, syncNow]);

  // Save changes a little after they are made. The timer is not restarted by
  // further changes, so long sessions are saved as they go.
  const changed = Boolean(accountId && ready && synced.base && !isEqual(state, synced.base));
  useEffect(() => {
    if (!changed) return undefined;
    const timer = window.setTimeout(syncNow, SAVE_DELAY);
    return () => window.clearTimeout(timer);
  }, [changed, synced, syncNow]);

  // Save when leaving; pick up other devices' study when coming back.
  useEffect(() => {
    if (!accountId) return undefined;
    const onVisibility = () => {
      const { state: now, synced: from } = latest.current;
      if (document.hidden ? !isEqual(now, from.base) : Date.now() - lastRun.current > REFRESH_AFTER) syncNow();
    };
    window.addEventListener('online', syncNow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('online', syncNow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [accountId, syncNow]);

  return { status, syncNow };
}
