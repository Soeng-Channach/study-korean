// Plain messages for the errors a learner can run into while logging in.

const MESSAGES = {
  'auth/invalid-credential': 'The email or password is not right. If you joined with Google, use Continue with Google.',
  'auth/wrong-password': 'The email or password is not right. If you joined with Google, use Continue with Google.',
  'auth/user-not-found': 'The email or password is not right. If you joined with Google, use Continue with Google.',
  'auth/email-already-in-use': 'There is already an account with this email. Log in instead.',
  'auth/invalid-email': 'This email address does not look right.',
  'auth/weak-password': 'This password is too weak. Use at least 8 characters.',
  'auth/password-does-not-meet-requirements': 'This password is too weak. Try a longer one with letters and numbers.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes, or reset your password.',
  'auth/user-disabled': 'This account has been turned off.',
  'auth/network-request-failed': 'No connection. Logging in needs internet, but you can keep studying without it.',
  'auth/operation-not-allowed': 'This way of logging in is not turned on for this app yet.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/unauthorized-domain':
    'Google log in is not allowed from this web address yet. You can use your email and password instead.'
};

export function authErrorMessage(error) {
  return MESSAGES[error?.code] || 'Something went wrong. Please try again.';
}

// The learner closed the Google window, so there is nothing to report.
export function isCancelled(error) {
  return ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'].includes(error?.code);
}

export const MIN_PASSWORD = 8;

// Returns a message for the first problem in the form, or null when it is fine.
export function checkAuthForm(mode, { email, password, confirmPassword }) {
  if (!email.trim()) return 'Enter your email address.';
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) return MESSAGES['auth/invalid-email'];
  if (mode === 'reset') return null;
  if (!password) return 'Enter your password.';
  if (mode === 'signup') {
    if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for your password.`;
    if (password !== confirmPassword) return 'The two passwords do not match.';
  }
  return null;
}
