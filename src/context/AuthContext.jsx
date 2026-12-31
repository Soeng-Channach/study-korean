import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { accountsEnabled } from '../lib/cloudConfig';
import { STORAGE_KEYS } from '../lib/constants';

const AuthContext = createContext(null);

// Firebase is only downloaded once it is needed.
let cloudPromise = null;
export function loadCloud() {
  cloudPromise ??= import('../lib/cloud.js').catch((error) => {
    cloudPromise = null;
    throw Object.assign(error, { code: 'auth/network-request-failed' });
  });
  return cloudPromise;
}

// The account is remembered here too, so a logged-in learner who opens the app
// offline goes straight to their own progress.
function readAccount() {
  if (!accountsEnabled) return null;
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.account));
    return stored?.id ? stored : null;
  } catch {
    return null;
  }
}

// True once someone on this device chose to study without an account.
function readGuest() {
  try {
    return localStorage.getItem(STORAGE_KEYS.guest) === '1';
  } catch {
    return false;
  }
}

function rememberAccount(account) {
  try {
    if (account) localStorage.setItem(STORAGE_KEYS.account, JSON.stringify(account));
    else localStorage.removeItem(STORAGE_KEYS.account);
  } catch {
    // Storage unavailable; Firebase still keeps the session.
  }
}

export function AuthProvider({ children }) {
  const [account, setAccountState] = useState(readAccount);
  const [isGuest, setIsGuestState] = useState(readGuest);
  // Set by the first log in attempt, or at once when an account is remembered.
  const [watching, setWatching] = useState(Boolean(account));

  const setAccount = useCallback((next) => {
    rememberAccount(next);
    setAccountState((current) =>
      current?.id === next?.id && current?.email === next?.email && current?.name === next?.name ? current : next
    );
  }, []);

  const setIsGuest = useCallback((next) => {
    setIsGuestState(next);
    try {
      if (next) localStorage.setItem(STORAGE_KEYS.guest, '1');
      else localStorage.removeItem(STORAGE_KEYS.guest);
    } catch {
      // Storage unavailable; the choice still applies until the app is closed.
    }
  }, []);

  // Follows log outs in other tabs and accounts that were turned off.
  useEffect(() => {
    if (!watching) return undefined;
    let stop = () => {};
    let cancelled = false;
    loadCloud()
      .then((cloud) => {
        if (!cancelled) stop = cloud.watchAccount(setAccount);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      stop();
    };
  }, [watching, setAccount]);

  const value = useMemo(
    () => ({
      accountsEnabled,
      account,
      // Without accounts set up there is nothing to log in to, so the app just opens.
      mustChoose: accountsEnabled && !account && !isGuest,
      studyAsGuest: () => setIsGuest(true),
      logIn: async (email, password) => {
        const cloud = await loadCloud();
        setAccount(await cloud.logIn(email, password));
        setWatching(true);
      },
      logInWithGoogle: async () => {
        const cloud = await loadCloud();
        setAccount(await cloud.logInWithGoogle());
        setWatching(true);
      },
      signUp: async (email, password, name) => {
        const cloud = await loadCloud();
        setAccount(await cloud.signUp(email, password, name));
        setWatching(true);
      },
      sendReset: async (email) => (await loadCloud()).sendReset(email),
      logOut: async () => {
        await (await loadCloud()).logOut();
        setIsGuest(false);
        setAccount(null);
      }
    }),
    [account, isGuest, setAccount, setIsGuest]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
