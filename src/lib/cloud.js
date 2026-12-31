// Everything that talks to Firebase: accounts (email and password, or Google) and the
// saved progress of each account. Loaded on demand, so learners who never log
// in don't download it.

import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile
} from 'firebase/auth';
import {
  Bytes,
  connectFirestoreEmulator,
  doc,
  getFirestore,
  runTransaction,
  serverTimestamp
} from 'firebase/firestore/lite';
import { firebaseConfig, emulatorEnabled } from './cloudConfig.js';
import { isEqual, mergeProgress } from './mergeProgress.js';
import { packProgress, unpackProgress } from './packProgress.js';

const FORMAT = 1;

const app = initializeApp(firebaseConfig);
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
const db = getFirestore(app);

if (emulatorEnabled) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8085);
}

const toAccount = (user) => (user ? { id: user.uid, email: user.email, name: user.displayName || '' } : null);

export const watchAccount = (callback) => onAuthStateChanged(auth, (user) => callback(toAccount(user)));

export async function logIn(email, password) {
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  return toAccount(user);
}

export async function logInWithGoogle() {
  const provider = new GoogleAuthProvider();
  // Always ask which Google account, for devices that several people use.
  provider.setCustomParameters({ prompt: 'select_account' });
  const { user } = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
  return toAccount(user);
}

export async function signUp(email, password, name) {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  // The account exists by now; a failed name change must not look like a failed sign up.
  if (name) await updateProfile(user, { displayName: name }).catch(() => {});
  return toAccount(user);
}

export const sendReset = (email) => sendPasswordResetEmail(auth, email);
export const logOut = () => signOut(auth);

// Saves `local` to the account and returns what the account now holds. When
// another device saved in the meantime (its `rev` differs from ours) the two
// are merged first.
export async function saveProgress(accountId, { local, base, rev }) {
  await auth.authStateReady(); // The stored log in is still being read just after the app opens
  if (auth.currentUser?.uid !== accountId) throw Object.assign(new Error('Not logged in'), { code: 'not-logged-in' });
  const ref = doc(db, 'progress', accountId);
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    const saved = snapshot.exists() ? snapshot.data() : null;
    if (saved && saved.format > FORMAT) throw Object.assign(new Error('Update needed'), { code: 'update-needed' });
    const remoteRev = saved?.rev ?? 0;
    let merged = local;
    let held = base; // What the account holds before this save
    if (saved && remoteRev !== rev) {
      held = await unpackProgress(saved.data.toUint8Array());
      merged = mergeProgress(base, local, held);
    }
    if (saved && isEqual(merged, held)) return { state: merged, rev: remoteRev };
    const nextRev = remoteRev + 1;
    transaction.set(ref, {
      format: FORMAT,
      rev: nextRev,
      data: Bytes.fromUint8Array(await packProgress(merged)),
      updatedAt: serverTimestamp()
    });
    return { state: merged, rev: nextRev };
  });
}
