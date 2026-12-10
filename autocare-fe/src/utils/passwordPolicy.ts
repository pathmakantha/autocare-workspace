import type { Strings } from '@/i18n/translations';

/**
 * Client-side mirror of the server's password rules (autocare-be/src/utils/password.ts).
 *
 * This exists purely so the user gets an instant, translated explanation instead of a
 * round trip and an English-only error. It is not a security control — the server
 * re-checks every rule, because anything enforced only in the app can be bypassed by
 * calling the API directly.
 */
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 72;

const COMMON_PASSWORDS = new Set([
  'password', 'password1', 'password12', 'password123', 'passw0rd', 'p@ssword1',
  '12345678', '123456789', '1234567890', 'qwerty123', 'qwertyuiop', 'abc12345',
  'iloveyou1', 'letmein123', 'admin123', 'welcome1', 'welcome123', 'football1',
  'monkey123', 'dragon123', 'baseball1', 'sunshine1', 'princess1', 'autocare1',
  'autocare123', 'test1234', 'changeme1', 'trustno1',
]);

/** Returns a translated error message, or null when the password is acceptable. */
export function validatePassword(password: string, t: Strings, email?: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    return t.passwordTooShort;
  }
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return t.passwordNeedsLetterAndNumber;
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return t.passwordTooCommon;
  }
  if (email) {
    const lower = password.toLowerCase();
    const emailLower = email.trim().toLowerCase();
    const local = emailLower.split('@')[0];
    if (lower === emailLower || (local.length >= 4 && lower === local)) {
      return t.passwordTooCommon;
    }
  }
  return null;
}
