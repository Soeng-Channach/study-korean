import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useConfirm } from '../components/ui/ConfirmDialog';
import { useLearning } from '../context/LearningContext';

// Firebase keeps retrying on a bad connection; don't leave the learner waiting.
const SAVE_TIMEOUT = 6000;

const ASK = {
  title: 'Log out?',
  message: 'Your progress is saved to your account first. Log in again any time to continue.',
  confirmText: 'Log out',
  cancelText: 'Cancel'
};

const ASK_UNSAVED = {
  title: 'Log out before saving?',
  message:
    'Your latest study could not be saved to your account. It stays on this device and will be saved the next time you log in here.',
  confirmText: 'Log out anyway',
  cancelText: 'Stay logged in',
  tone: 'warning'
};

// Asks, saves, then logs out. Offline the one question already carries the
// warning; it is only asked separately when a save fails unexpectedly.
export function useLogOut() {
  const { syncNow, leaveAccount } = useLearning();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const logOut = useCallback(async () => {
    const online = navigator.onLine;
    if (!(await confirm(online ? ASK : ASK_UNSAVED))) return;
    setBusy(true);
    try {
      const saved =
        online &&
        (await Promise.race([
          syncNow(),
          new Promise((resolve) => {
            window.setTimeout(() => resolve(false), SAVE_TIMEOUT);
          })
        ]));
      if (online && !saved && !(await confirm(ASK_UNSAVED))) return;
      await leaveAccount({ saved });
      navigate('/login');
    } finally {
      setBusy(false);
    }
  }, [confirm, leaveAccount, navigate, syncNow]);

  return { logOut, loggingOut: busy };
}
