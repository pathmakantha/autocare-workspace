import { sendAccountEmail } from '../utils/mailer';
import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { signToken } from '../utils/jwt';
import { getFirebaseAuth } from '../firebaseAdmin';
import { toUserDto } from '../utils/userDto';
import {
  fakePasswordCheck,
  hashPassword,
  isDerivedFromEmail,
  passwordSchema,
  verifyPassword,
} from '../utils/password';
import { boundedString, emailSchema } from '../utils/validation';

const registerSchema = z.object({
  name: boundedString(80),
  email: emailSchema,
  password: passwordSchema,
});

const loginSchema = z.object({
  email: emailSchema,
  // No policy check on login: the stored password may predate the current rules, and
  // telling a caller their guess was "too short" is free information.
  password: z.string().min(1).max(200),
});

const googleAuthSchema = z.object({
  idToken: z.string().min(1).max(4096),
});

const updateProfileSchema = z.object({
  name: boundedString(80),
  phone: z.string().trim().max(32).regex(/^[+\d\s()-]*$/, 'Enter a valid phone number').optional(),
});

/** Same wording for every credential failure, so nothing distinguishes the cases. */
const INVALID_CREDENTIALS = 'Invalid email or password';

function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message || 'Invalid input';
}

const welcomeEmail = (email: string) =>
  sendAccountEmail(email, 'Welcome to RiyaLog',
    'Your RiyaLog account is ready. Add a vehicle, track its maintenance and set reminders.',
    { label: 'Open RiyaLog', url: 'https://riyalog.com/app' });

export async function register(req: Request, res: Response) {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: firstIssue(parsed.error) });
  }
  const { name, email, password } = parsed.data;

  if (isDerivedFromEmail(password, email)) {
    return res.status(400).json({ message: 'Password must not be your email address' });
  }

  const hashed = await hashPassword(password);

  // Relying on the unique index rather than a read-then-write closes the race where
  // two simultaneous registrations for one address both pass the existence check.
  try {
    const user = await prisma.user.create({ data: { name, email, password: hashed } });
    await welcomeEmail(user.email);
    const token = signToken({ userId: user.id, tokenVersion: user.tokenVersion });
    return res.status(201).json({ token, user: toUserDto(user) });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }
    throw err;
  }
}

export async function login(req: Request, res: Response) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: firstIssue(parsed.error) });
  }
  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.password) {
    // Burn the same ~250ms a real bcrypt comparison costs, so response time doesn't
    // reveal whether the address is registered.
    await fakePasswordCheck(password);
    return res.status(401).json({ message: INVALID_CREDENTIALS });
  }
  const valid = await verifyPassword(password, user.password);
  if (!valid || user.suspendedAt) {
    return res.status(401).json({ message: INVALID_CREDENTIALS });
  }
  const token = signToken({ userId: user.id, tokenVersion: user.tokenVersion });
  return res.json({ token, user: toUserDto(user) });
}

export async function googleAuth(req: Request, res: Response) {
  const parsed = googleAuthSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: firstIssue(parsed.error) });
  }
  const { idToken } = parsed.data;

  let decoded;
  try {
    const auth = await getFirebaseAuth();
    // checkRevoked also rejects tokens belonging to a disabled or signed-out-everywhere
    // Firebase user, which plain verification would happily accept until expiry.
    decoded = await auth.verifyIdToken(idToken, true);
  } catch (err) {
    console.error('Google sign-in token verification failed:', err);
    return res.status(401).json({ message: 'Invalid or expired Google sign-in token' });
  }

  const { uid, email: rawEmail, email_verified: emailVerified, name } = decoded;
  if (!rawEmail) {
    return res.status(400).json({ message: 'Google account has no email' });
  }
  // An unverified address must never be trusted to match an existing local account —
  // that is an account takeover by signing up to an identity provider with someone
  // else's email.
  if (!emailVerified) {
    return res.status(403).json({ message: 'Your Google email address is not verified' });
  }
  const email = rawEmail.toLowerCase();

  let user = await prisma.user.findUnique({ where: { firebaseUid: uid } });
  if (!user) {
    user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      user = await prisma.user.update({ where: { id: user.id }, data: { firebaseUid: uid } });
    } else {
      user = await prisma.user.create({
        data: { name: (name || email.split('@')[0]).slice(0, 80), email, firebaseUid: uid },
      });
      await welcomeEmail(user.email);
    }
  }

  if (user.suspendedAt) return res.status(401).json({ message: INVALID_CREDENTIALS });
  const token = signToken({ userId: user.id, tokenVersion: user.tokenVersion });
  return res.json({ token, user: toUserDto(user) });
}

export async function me(req: Request, res: Response) {
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return res.status(404).json({ message: 'User not found' });
  return res.json({ user: toUserDto(user) });
}

/**
 * Profile edits cover name and phone only.
 *
 * Email is deliberately not changeable here: the address is the identity the password
 * reset flow proves control of, so letting it be swapped on a bare session token means
 * a stolen token can be turned into permanent ownership of the account. Changing it
 * needs a verification round trip to the new address, which this app does not have yet.
 */
export async function updateMe(req: Request, res: Response) {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: firstIssue(parsed.error) });
  }
  const { name, phone } = parsed.data;

  const user = await prisma.user.update({
    where: { id: req.userId },
    data: { name, phone: phone ? phone : null },
  });
  return res.json({ user: toUserDto(user) });
}

/** Invalidates every session token for the caller's account, on every device. */
export async function logoutAll(req: Request, res: Response) {
  const user = await prisma.user.update({
    where: { id: req.userId },
    data: { tokenVersion: { increment: 1 } },
  });
  return res.json({ ok: true, user: toUserDto(user) });
}

const deleteAccountSchema = z.object({
  // Accounts with a password confirm with it; Google-only accounts retype their email.
  password: z.string().min(1).max(200).optional(),
  email: z.string().trim().max(320).optional(),
});

/**
 * Permanently deletes the account and everything stored with it (vehicles, records,
 * documents, reminders, expenses, reset codes all cascade from User). A stolen session
 * alone must not be enough, so the caller proves it again: the password, or for an
 * account that only signs in with Google, its email address typed out.
 */
export async function deleteAccount(req: Request, res: Response) {
  const parsed = deleteAccountSchema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed.error) });
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return res.status(404).json({ message: 'Account not found' });

  if (user.password) {
    const ok = parsed.data.password ? await verifyPassword(parsed.data.password, user.password) : false;
    if (!ok) return res.status(401).json({ message: 'Password is incorrect' });
  } else if ((parsed.data.email ?? '').toLowerCase() !== user.email.toLowerCase()) {
    return res.status(401).json({ message: 'Type your email address to confirm' });
  }

  const deletable = await prisma.$transaction(async (db) => {
    await db.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
    const billing = await db.proCheckout.findFirst({
      where: { userId: user.id, OR: [{ status: 'ACTIVE' }, { status: 'PENDING', createdAt: { gt: new Date(Date.now() - 45 * 60_000) } }] },
      select: { id: true },
    });
    if (billing) return false;
    await db.user.delete({ where: { id: user.id } });
    return true;
  });
  if (!deletable) return res.status(409).json({ message: 'Cancel RiyaLog Home billing or wait for the pending checkout to expire before deleting your account' });

  // Also remove the sign-in record Google sign-in created in our Firebase project. The
  // AutoCare data is already gone, so a failure here is logged, not reported as one.
  if (user.firebaseUid) {
    try {
      await (await getFirebaseAuth()).deleteUser(user.firebaseUid);
    } catch (err) {
      console.warn('Account deleted but its Firebase sign-in record was not:', (err as Error).message);
    }
  }
  return res.json({ ok: true });
}
