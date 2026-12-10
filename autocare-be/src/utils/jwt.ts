import jwt from 'jsonwebtoken';
import env from '../config/env';

/**
 * Both token kinds are signed with the same secret, so every claim that separates
 * them is verified explicitly: `purpose` distinguishes the two, and `iss`/`aud`
 * stop a token minted by some other service that happens to share the secret from
 * being accepted here.
 */
const BASE_VERIFY: jwt.VerifyOptions = {
  algorithms: ['HS256'],
  issuer: env.jwtIssuer,
  audience: env.jwtAudience,
};

export interface JwtPayload {
  userId: string;
  /**
   * Copy of User.tokenVersion at sign time. Bumping that column invalidates every
   * token issued before the bump, which is what makes "log out everywhere" and
   * post-password-reset session revocation possible with stateless tokens.
   */
  tokenVersion: number;
}

export interface ResetTokenPayload {
  userId: string;
  purpose: 'password-reset';
  /** The specific PasswordResetCode row this token was minted from. */
  codeId: string;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign({ userId: payload.userId, tokenVersion: payload.tokenVersion }, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: env.sessionTtl,
    issuer: env.jwtIssuer,
    audience: env.jwtAudience,
    subject: payload.userId,
  } as jwt.SignOptions);
}

export function verifyToken(token: string): JwtPayload {
  const decoded = jwt.verify(token, env.jwtSecret, BASE_VERIFY) as JwtPayload & {
    purpose?: string;
  };
  // Reset tokens are signed with the same secret and also carry a userId, so a session
  // check must refuse anything with a purpose claim - otherwise a 15-minute reset token
  // would be accepted as a full session token.
  if (decoded.purpose) {
    throw new Error('Token is not a session token');
  }
  if (typeof decoded.userId !== 'string' || typeof decoded.tokenVersion !== 'number') {
    throw new Error('Session token is missing required claims');
  }
  return { userId: decoded.userId, tokenVersion: decoded.tokenVersion };
}

/** Short-lived, single-purpose token proving the user just passed the emailed code check. */
export function signResetToken(payload: ResetTokenPayload): string {
  return jwt.sign(payload, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: env.resetTokenTtl,
    issuer: env.jwtIssuer,
    audience: env.jwtAudience,
    subject: payload.userId,
  } as jwt.SignOptions);
}

export function verifyResetToken(token: string): ResetTokenPayload {
  const decoded = jwt.verify(token, env.jwtSecret, BASE_VERIFY) as ResetTokenPayload;
  if (decoded.purpose !== 'password-reset') {
    throw new Error('Token is not a password-reset token');
  }
  if (typeof decoded.userId !== 'string' || typeof decoded.codeId !== 'string') {
    throw new Error('Reset token is missing required claims');
  }
  return decoded;
}
