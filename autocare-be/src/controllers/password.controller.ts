import crypto from 'crypto';
import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../prisma';
import type { Authorize } from '../admin/authority';
import { signResetToken, signToken, verifyResetToken } from '../utils/jwt';
import { buildResetCodeEmail, sendAccountEmail, sendMail } from '../utils/mailer';
import { toUserDto } from '../utils/userDto';
import { hashPassword, isDerivedFromEmail, passwordSchema } from '../utils/password';
import { emailSchema } from '../utils/validation';

const CODE_TTL_MINUTES = 15;
const MAX_VERIFY_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 60;

const forgotSchema = z.object({ email: emailSchema });
const verifySchema = z.object({
  email: emailSchema,
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code'),
});
const resetSchema = z.object({
  resetToken: z.string().min(1).max(4096),
  password: passwordSchema,
});
const setPasswordSchema = z.object({ password: passwordSchema });

/** Cryptographically random 6-digit code — Math.random() is not acceptable here. */
function generateCode(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}

export async function forgotPassword(req: Request, res: Response) {
  const parsed = forgotSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid input' });
  }
  const { email } = parsed.data;

  // Always answer identically whether or not the address is registered. Anything else
  // turns this endpoint into an account-enumeration oracle.
  const genericResponse = {
    message: 'If that email has an account, a reset code is on its way.',
  };

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.json(genericResponse);

  if (!user.suspendedAt) await issuePasswordResetCode(user.id, user.email).catch(() => {});

  return res.json(genericResponse);
}

/** Shared, throttled reset delivery. The code is never returned to the caller. `authorize` is for admins. */
export async function issuePasswordResetCode(userId: string, email: string, authorize?: Authorize): Promise<'sent' | 'cooldown' | 'unavailable'> {
  const code = generateCode();
  const codeHash = await hashPassword(code);
  const issued = await prisma.$transaction(async (db) => {
    await authorize?.(db, [userId]);
    await db.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const user = await db.user.findUnique({ where: { id: userId }, select: { suspendedAt: true } });
    if (!user || user.suspendedAt) return false;
    const latest = await db.passwordResetCode.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } });
    if (latest && Date.now() - latest.createdAt.getTime() < RESEND_COOLDOWN_SECONDS * 1000) return false;
    await db.passwordResetCode.deleteMany({ where: { userId } });
    await db.passwordResetCode.create({ data: { userId, codeHash, expiresAt: new Date(Date.now() + CODE_TTL_MINUTES * 60_000) } });
    return true;
  });
  if (!issued) return 'cooldown';
  try {
    const result = await sendMail({ to: email, ...buildResetCodeEmail(code, CODE_TTL_MINUTES) });
    return result.delivered ? 'sent' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export async function verifyResetCode(req: Request, res: Response) {
  const parsed = verifySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid input' });
  }
  const { email, code } = parsed.data;

  // One message for every failure mode, so a caller can't tell "no such account" from
  // "wrong code" from "expired".
  const invalid = () => res.status(400).json({ message: 'That code is not valid or has expired.' });

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.suspendedAt) return invalid();

  const record = await prisma.passwordResetCode.findFirst({
    where: { userId: user.id, consumedAt: null },
    orderBy: { createdAt: 'desc' },
  });
  if (!record) return invalid();
  if (record.expiresAt < new Date()) return invalid();
  if (record.attempts >= MAX_VERIFY_ATTEMPTS) return invalid();

  // Count the attempt before checking it. Incrementing only on failure means a crash
  // (or a client that abandons the response) leaves the counter untouched, and the
  // per-code attempt cap is the main thing standing between a million-wide code space
  // and an offline-speed guessing loop.
  const attempted = await prisma.passwordResetCode.update({
    where: { id: record.id },
    data: { attempts: { increment: 1 } },
  });
  if (attempted.attempts > MAX_VERIFY_ATTEMPTS) return invalid();

  const matches = await bcrypt.compare(code, record.codeHash);
  if (!matches) return invalid();

  // The code itself is now spent as far as the client is concerned — it trades it for a
  // short-lived token bound to this exact code row, so the final step can't be replayed
  // with a guessed code.
  const resetToken = signResetToken({
    userId: user.id,
    purpose: 'password-reset',
    codeId: record.id,
  });
  return res.json({ resetToken });
}

export async function resetPassword(req: Request, res: Response) {
  const parsed = resetSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid input' });
  }
  const { resetToken, password } = parsed.data;

  const expired = () =>
    res.status(400).json({ message: 'This reset session has expired. Please start again.' });

  let payload;
  try {
    payload = verifyResetToken(resetToken);
  } catch {
    return expired();
  }

  const record = await prisma.passwordResetCode.findUnique({ where: { id: payload.codeId } });
  if (!record || record.userId !== payload.userId || record.consumedAt || record.expiresAt < new Date()) {
    return expired();
  }

  const owner = await prisma.user.findUnique({ where: { id: payload.userId } });
  if (!owner || owner.suspendedAt) return expired();
  if (isDerivedFromEmail(password, owner.email)) {
    return res.status(400).json({ message: 'Password must not be your email address' });
  }

  const hashed = await hashPassword(password);
  const [user] = await prisma.$transaction([
    prisma.user.update({
      where: { id: payload.userId },
      // A password reset is the one moment where existing sessions must die: if the
      // reset happened because the account was compromised, leaving the attacker's
      // 7-day token valid defeats the entire exercise.
      data: { password: hashed, tokenVersion: { increment: 1 } },
    }),
    // Consume this code and drop any other outstanding ones for the account.
    prisma.passwordResetCode.update({ where: { id: record.id }, data: { consumedAt: new Date() } }),
    prisma.passwordResetCode.deleteMany({
      where: { userId: payload.userId, id: { not: record.id } },
    }),
  ]);

  await sendAccountEmail(user.email, 'Your RiyaLog password was changed',
    'Your RiyaLog password was reset. If you didn’t make this change, reset it again from the sign-in page.',
    { label: 'Go to sign-in', url: 'https://riyalog.com/sign-in' });

  // Freshly signed against the *new* tokenVersion, so the user stays logged in on this
  // device while every other session is revoked.
  const token = signToken({ userId: user.id, tokenVersion: user.tokenVersion });
  return res.json({ token, user: toUserDto(user) });
}

/**
 * Used by the mandatory "create a password" step after a Google sign-up. Deliberately
 * only works while the account has no password — changing an existing one has to go
 * through the reset flow (which proves control of the mailbox).
 */
export async function setPassword(req: Request, res: Response) {
  const parsed = setPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid input' });
  }

  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return res.status(404).json({ message: 'User not found' });
  if (user.password) {
    return res.status(409).json({ message: 'This account already has a password.' });
  }
  if (isDerivedFromEmail(parsed.data.password, user.email)) {
    return res.status(400).json({ message: 'Password must not be your email address' });
  }

  const hashed = await hashPassword(parsed.data.password);
  // Guarded on password still being null, so two concurrent calls can't race and the
  // second can't overwrite the first caller's chosen password.
  const result = await prisma.user.updateMany({
    where: { id: user.id, password: null },
    data: { password: hashed },
  });
  if (result.count === 0) {
    return res.status(409).json({ message: 'This account already has a password.' });
  }

  const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  return res.json({ user: toUserDto(updated) });
}
