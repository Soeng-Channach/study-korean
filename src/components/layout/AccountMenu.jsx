import { useEffect, useRef, useState } from 'react';
import { Loader2, LogOut, Settings } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLogOut } from '../../hooks/useLogOut';

const itemClass =
  'flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-60 dark:text-slate-200 dark:hover:bg-slate-800';

// The round initial in the header, with the account and log out behind it.
export default function AccountMenu() {
  const { account } = useAuth();
  const { logOut, loggingOut } = useLogOut();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const container = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!container.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function handleLogOut() {
    setOpen(false);
    logOut();
  }

  return (
    <div ref={container} className="relative">
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((shown) => !shown)}
        aria-label={`Account: ${account.email}`}
        aria-expanded={open}
        aria-controls="account-menu"
        title={account.email}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold uppercase text-white transition hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
      >
        {loggingOut ? (
          <Loader2 size={16} className="animate-spin" aria-label="Logging out" />
        ) : (
          Array.from(account.name || account.email || '?')[0]
        )}
      </button>
      {open ? (
        <div
          id="account-menu"
          className="absolute right-0 top-full mt-2 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-soft dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="mb-1 border-b border-slate-100 px-3 pb-2.5 pt-1.5 dark:border-slate-800">
            {account.name ? (
              <p className="truncate text-sm font-bold text-slate-950 dark:text-white">{account.name}</p>
            ) : null}
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">{account.email}</p>
          </div>
          <Link to="/settings" onClick={() => setOpen(false)} className={itemClass}>
            <Settings size={16} aria-hidden="true" />
            Settings
          </Link>
          <button type="button" onClick={handleLogOut} disabled={loggingOut} className={itemClass}>
            <LogOut size={16} aria-hidden="true" />
            Log out
          </button>
        </div>
      ) : null}
    </div>
  );
}
