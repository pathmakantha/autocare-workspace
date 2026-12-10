import bcrypt from 'bcryptjs';
import { z } from 'zod';
import env from '../config/env';

export const MIN_PASSWORD_LENGTH = 8;
/**
 * bcrypt silently truncates input at 72 bytes, so anything longer adds no strength
 * while letting a caller push megabyte-sized strings through a deliberately slow
 * hash function — a cheap CPU-exhaustion vector. Cap it well below that.
 */
export const MAX_PASSWORD_LENGTH = 72;

/**
 * Deliberately modest: long enough to defeat the obvious dictionary words, but not
 * a symbol-class checklist that pushes people towards `Passw0rd!`. Length is what
 * actually matters, so that is what is enforced hardest.
 */
export const passwordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`)
  .max(MAX_PASSWORD_LENGTH, `Password must be at most ${MAX_PASSWORD_LENGTH} characters`)
  .refine((v) => /[a-zA-Z]/.test(v), 'Password must contain a letter')
  .refine((v) => /\d/.test(v), 'Password must contain a number')
  .refine((v) => !COMMON_PASSWORDS.has(v.toLowerCase()), 'That password is too common');

/**
 * The handful of passwords that dominate every credential-stuffing list. A full
 * breach-corpus check (e.g. the Pwned Passwords range API) would be better, but
 * that needs an outbound call on the signup path; this catches the worst offenders
 * for free.
 */
const COMMON_PASSWORDS = new Set([
  'password', 'password1', 'password12', 'password123', 'passw0rd', 'p@ssword1',
  '12345678', '123456789', '1234567890', 'qwerty123', 'qwertyuiop', 'abc12345',
  'iloveyou1', 'letmein123', 'admin123', 'welcome1', 'welcome123', 'football1',
  'monkey123', 'dragon123', 'baseball1', 'sunshine1', 'princess1', 'autocare1',
  'autocare123', 'test1234', 'changeme1', 'trustno1',
]);

/** Rejects a password that is just the account's own email or its local part. */
export function isDerivedFromEmail(password: string, email: string): boolean {
  const lower = password.toLowerCase();
  const emailLower = email.toLowerCase();
  const local = emailLower.split('@')[0];
  return lower === emailLower || (local.length >= 4 && lower === local);
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, env.bcryptRounds);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * A bcrypt comparison against a throwaway hash, used on the "no such user" branch
 * of login. Without it, a missing account answers measurably faster than a wrong
 * password, which turns the login endpoint into an account-enumeration oracle.
 */
const DUMMY_HASH = '$2a$12$qXDvzZy5Iz5h7/74TRTRI.A96ovE3y7gUHEIZzpGS03n7oAeO5vqy';
export async function fakePasswordCheck(password: string): Promise<void> {
  await bcrypt.compare(password, DUMMY_HASH).catch(() => false);
}
