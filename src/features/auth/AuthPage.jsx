import { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, LogIn, MailCheck, UserPlus } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import { loadCloud, useAuth } from '../../context/AuthContext';
import { useLearning } from '../../context/LearningContext';
import { usePageMeta } from '../../hooks/usePageMeta';
import { authErrorMessage, checkAuthForm, isCancelled, MIN_PASSWORD } from '../../lib/authErrors';
import { STORAGE_KEYS } from '../../lib/constants';
import { hasProgress } from '../../lib/mergeProgress';

const copy = {
  login: {
    title: 'Log in',
    intro: 'Pick up your study where you left off, on any device.',
    submit: 'Log in',
    busy: 'Logging in…',
    icon: LogIn
  },
  signup: {
    title: 'Create your account',
    intro: 'Save your progress online and study on your phone and computer.',
    submit: 'Create account',
    busy: 'Creating account…',
    icon: UserPlus
  },
  reset: {
    title: 'Reset your password',
    intro: 'Enter your email and we will send you a link to choose a new password.',
    submit: 'Send reset link',
    busy: 'Sending…',
    icon: MailCheck
  }
};

const inputClass =
  'min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-950 transition placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white';
const linkClass =
  'rounded font-semibold text-brand-700 underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-200';

function Field({ id, label, hint, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
        {label}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function setAddDeviceProgress(add) {
  try {
    if (add) localStorage.setItem(STORAGE_KEYS.addDeviceProgress, '1');
    else localStorage.removeItem(STORAGE_KEYS.addDeviceProgress);
  } catch {
    // Storage unavailable; the progress stays on the device.
  }
}

export default function AuthPage({ mode }) {
  const text = copy[mode];
  usePageMeta(text.title, text.intro);
  const { accountsEnabled, account, studyAsGuest, logIn, logInWithGoogle, signUp, sendReset } = useAuth();
  const { state } = useLearning();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: location.state?.email || '', password: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [addProgress, setAddProgress] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(false);

  // The three forms share this component, so clear what belongs to the last one.
  useEffect(() => {
    setError(null);
    setSent(false);
    setForm((current) => ({ ...current, password: '', confirmPassword: '' }));
  }, [mode]);

  // Have Firebase ready before the click: browsers only allow the Google window
  // to open right after one.
  useEffect(() => {
    if (accountsEnabled) loadCloud().catch(() => {});
  }, [accountsEnabled]);

  if (account) return <Navigate to={location.state?.from || '/'} replace />;

  const deviceHasProgress = hasProgress(state);
  const linkState = { email: form.email, from: location.state?.from };
  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    const problem = checkAuthForm(mode, form);
    setError(problem);
    if (problem) return;
    setBusy(true);
    const email = form.email.trim();
    try {
      if (mode === 'reset') {
        await sendReset(email);
        setSent(true);
      } else {
        setAddDeviceProgress(deviceHasProgress && addProgress);
        if (mode === 'login') await logIn(email, form.password);
        else await signUp(email, form.password, form.name.trim());
      }
    } catch (failure) {
      if (mode === 'reset' && failure?.code === 'auth/user-not-found') {
        // Same answer either way, so nobody can test which emails have accounts.
        setSent(true);
      } else {
        setAddDeviceProgress(false);
        setError(authErrorMessage(failure));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    if (busy) return;
    setError(null);
    setBusy(true);
    setAddDeviceProgress(deviceHasProgress && addProgress);
    try {
      await logInWithGoogle();
    } catch (failure) {
      setAddDeviceProgress(false);
      if (!isCancelled(failure)) setError(authErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-slate-950 dark:text-white">{text.title}</h2>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{text.intro}</p>
      </div>

      {!accountsEnabled ? (
        <p
          role="status"
          className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-100 dark:ring-amber-500/30"
        >
          Accounts are not set up yet, so this form does not work. Everything else in the app does, and your progress is
          saved on this device.
        </p>
      ) : null}

      <Card>
        {sent ? (
          <div role="status" className="flex items-start gap-3">
            <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-mint-600 dark:text-mint-300" aria-hidden="true" />
            <div>
              <p className="font-bold text-slate-950 dark:text-white">Check your email</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                If {form.email.trim()} has an account, a reset link is on its way. Look in your spam folder too.
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <fieldset disabled={busy || !accountsEnabled} className="min-w-0 space-y-4">
              {mode === 'signup' ? (
                <Field id="auth-name" label="Name (optional)">
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    maxLength={60}
                    value={form.name}
                    onChange={set('name')}
                    className={inputClass}
                  />
                </Field>
              ) : null}
              <Field id="auth-email" label="Email">
                <input
                  id="auth-email"
                  type="email"
                  autoComplete={mode === 'signup' ? 'email' : 'username'}
                  autoCapitalize="none"
                  spellCheck="false"
                  value={form.email}
                  onChange={set('email')}
                  className={inputClass}
                />
              </Field>
              {mode !== 'reset' ? (
                <Field
                  id="auth-password"
                  label="Password"
                  hint={mode === 'signup' ? `At least ${MIN_PASSWORD} characters.` : null}
                >
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      aria-describedby={mode === 'signup' ? 'auth-password-hint' : undefined}
                      value={form.password}
                      onChange={set('password')}
                      className={`${inputClass} pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((shown) => !shown)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-400 dark:hover:text-white"
                    >
                      {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                    </button>
                  </div>
                </Field>
              ) : null}
              {mode === 'signup' ? (
                <Field id="auth-confirm" label="Repeat password">
                  <input
                    id="auth-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={form.confirmPassword}
                    onChange={set('confirmPassword')}
                    className={inputClass}
                  />
                </Field>
              ) : null}
              {mode === 'login' ? (
                <p className="text-right text-sm">
                  <Link to="/forgot-password" state={linkState} className={linkClass}>
                    Forgot password?
                  </Link>
                </p>
              ) : null}
              {mode !== 'reset' && deviceHasProgress ? (
                <label className="flex cursor-pointer items-start gap-3 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={addProgress}
                    onChange={(event) => setAddProgress(event.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
                  />
                  <span>
                    <span className="font-semibold">Add the progress on this device to my account.</span> Turn this off
                    if someone else studied here.
                  </span>
                </label>
              ) : null}
              {error ? (
                <p
                  role="alert"
                  className="rounded-lg bg-coral-50 px-3 py-2 text-sm text-coral-700 dark:bg-coral-500/15 dark:text-coral-100"
                >
                  {error}
                </p>
              ) : null}
              <Button type="submit" icon={text.icon} className="min-h-11 w-full">
                {busy ? text.busy : text.submit}
              </Button>
              {mode !== 'reset' ? (
                <>
                  <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                    or
                    <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                  </div>
                  <Button variant="secondary" icon={GoogleMark} onClick={handleGoogle} className="min-h-11 w-full">
                    Continue with Google
                  </Button>
                </>
              ) : null}
            </fieldset>
          </form>
        )}
      </Card>

      <p className="text-center text-sm text-slate-600 dark:text-slate-300">
        {mode === 'login' ? 'New here? ' : mode === 'signup' ? 'Already have an account? ' : 'Remembered it? '}
        <Link to={mode === 'login' ? '/signup' : '/login'} state={linkState} className={linkClass}>
          {mode === 'login' ? 'Create an account' : 'Log in'}
        </Link>
      </p>
      <p className="text-center text-xs text-slate-500 dark:text-slate-400">
        You can also{' '}
        <Link to={location.state?.from || '/'} onClick={studyAsGuest} className={linkClass}>
          study without an account
        </Link>
        . Your progress then stays on this device.
      </p>
    </div>
  );
}
