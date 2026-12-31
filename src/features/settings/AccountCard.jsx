import { CloudUpload, LogIn, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import { useAuth } from '../../context/AuthContext';
import { useLearning } from '../../context/LearningContext';
import { useLogOut } from '../../hooks/useLogOut';

const statuses = {
  saving: { tone: 'blue', label: 'Saving…', text: 'Saving your progress to your account.' },
  saved: { tone: 'green', label: 'Saved', text: 'Your progress is saved to your account as you study.' },
  waiting: {
    tone: 'amber',
    label: 'Not saved yet',
    text: 'Your latest study is safe on this device. It will be saved to your account when the connection is back.'
  },
  'update-needed': {
    tone: 'amber',
    label: 'Update needed',
    text: 'Your account was used with a newer version of this app. Reload the page to update.'
  }
};

export default function AccountCard() {
  const { account } = useAuth();
  const { syncStatus, syncNow } = useLearning();
  const navigate = useNavigate();
  const { logOut, loggingOut } = useLogOut();
  const status = statuses[syncStatus] || statuses.saving;

  if (!account) {
    return (
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h3 className="font-bold text-slate-950 dark:text-white">Account</h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Log in to save your progress online and study on more than one device.
            </p>
          </div>
          <Button icon={LogIn} onClick={() => navigate('/login', { state: { from: '/settings' } })}>
            Log in
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="truncate font-bold text-slate-950 dark:text-white">{account.name || 'Account'}</h3>
          <p className="truncate text-sm text-slate-500 dark:text-slate-400">{account.email}</p>
        </div>
        <Badge tone={status.tone} className="shrink-0">
          {status.label}
        </Badge>
      </div>
      <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
        {status.text} PDFs in your library stay on this device only.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="secondary" icon={CloudUpload} disabled={loggingOut || syncStatus === 'saving'} onClick={syncNow}>
          Save now
        </Button>
        <Button variant="secondary" icon={LogOut} disabled={loggingOut} onClick={logOut}>
          Log out
        </Button>
      </div>
    </Card>
  );
}
