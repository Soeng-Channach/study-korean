import { describe, expect, it } from 'vitest';
import { authErrorMessage, checkAuthForm, isCancelled } from '../src/lib/authErrors.js';

const form = { email: 'a@b.co', password: 'longenough', confirmPassword: 'longenough' };

describe('log in form', () => {
  it('accepts a complete form', () => {
    expect(checkAuthForm('login', form)).toBeNull();
    expect(checkAuthForm('signup', form)).toBeNull();
    expect(checkAuthForm('reset', { email: ' a@b.co ', password: '' })).toBeNull();
  });

  it('names the first problem', () => {
    expect(checkAuthForm('login', { ...form, email: 'nope' })).toMatch(/email/);
    expect(checkAuthForm('login', { ...form, password: '' })).toMatch(/password/);
    expect(checkAuthForm('signup', { ...form, password: 'short' })).toMatch(/8 characters/);
    expect(checkAuthForm('signup', { ...form, confirmPassword: 'other' })).toMatch(/do not match/);
  });

  it('does not reveal whether the email or the password was wrong', () => {
    expect(authErrorMessage({ code: 'auth/user-not-found' })).toBe(authErrorMessage({ code: 'auth/wrong-password' }));
    expect(authErrorMessage(new Error('x'))).toMatch(/went wrong/);
  });

  it('stays quiet when the Google window is closed, but not when it is blocked', () => {
    expect(isCancelled({ code: 'auth/popup-closed-by-user' })).toBe(true);
    expect(isCancelled({ code: 'auth/popup-blocked' })).toBe(false);
    expect(authErrorMessage({ code: 'auth/popup-blocked' })).toMatch(/pop-ups/);
  });
});
