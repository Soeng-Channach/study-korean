import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useConfirm } from '../components/ui/ConfirmDialog';
import { useLearning } from '../context/LearningContext';

// Firebase keeps retrying on a bad connection; don't leave the learner waiting.
const SAVE_TIMEOUT = 6000;

// Logs out after saving, and asks first when the latest study can't be saved.
export function useLogOut() {
  const { syncNow, leaveAccount } = useLearning();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const logOut = useCallback(async () => {
    setBusy(true);
    try {
      const saved = await Promise.race([
        syncNow(),
        new Promise((resolve) => {
          window.setTimeout(() => resolve(false), SAVE_TIMEOUT);
        })
      ]);
      if (!saved) {
        const ok = await confirm({
          title: 'Log out before saving?',
          message:
            'Your latest study could not be saved to your account. It stays on this device and will be saved the next time you log in here.',
          confirmText: 'Log out anyway',
          cancelText: 'Stay logged in',
          tone: 'warning'
        });
        if (!ok) return;
      }
      await leaveAccount({ saved });
      navigate('/login');
    } finally {
      setBusy(false);
    }
  }, [confirm, leaveAccount, navigate, syncNow]);

  return { logOut, loggingOut: busy };
}
