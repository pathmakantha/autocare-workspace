/**
 * Wallet pass credentials. Every value is optional: with a provider's values unset, the
 * API reports that provider as unavailable (GET /api/wallet/status) and its endpoint
 * answers 503, instead of the whole API refusing to boot.
 *
 * Keys and certificates may be given either as PEM text (with literal "\n" escapes, the
 * usual way to put a multi-line value in a hosting dashboard) or as base64 of the PEM.
 */

function pemFromEnv(name: string): string | undefined {
  const raw = process.env[name]?.trim();
  if (!raw) return undefined;
  if (raw.includes('-----BEGIN')) return raw.replace(/\\n/g, '\n');
  const decoded = Buffer.from(raw, 'base64').toString('utf8');
  return decoded.includes('-----BEGIN') ? decoded : undefined;
}

function text(name: string): string | undefined {
  const v = process.env[name]?.trim();
  return v ? v : undefined;
}

export interface AppleWalletConfig {
  passTypeIdentifier: string;
  teamIdentifier: string;
  signerCert: string;
  signerKey: string;
  signerKeyPassphrase?: string;
  wwdr: string;
}

export interface GoogleWalletConfig {
  issuerId: string;
  serviceAccountEmail: string;
  privateKey: string;
}

export function appleWalletConfig(): AppleWalletConfig | null {
  const passTypeIdentifier = text('APPLE_PASS_TYPE_ID');
  const teamIdentifier = text('APPLE_TEAM_ID');
  const signerCert = pemFromEnv('APPLE_PASS_CERT');
  const signerKey = pemFromEnv('APPLE_PASS_KEY');
  const wwdr = pemFromEnv('APPLE_WWDR_CERT');
  if (!passTypeIdentifier || !teamIdentifier || !signerCert || !signerKey || !wwdr) return null;
  return { passTypeIdentifier, teamIdentifier, signerCert, signerKey, wwdr, signerKeyPassphrase: text('APPLE_PASS_KEY_PASSPHRASE') };
}

export function googleWalletConfig(): GoogleWalletConfig | null {
  const issuerId = text('GOOGLE_WALLET_ISSUER_ID');
  const serviceAccountEmail = text('GOOGLE_WALLET_SA_EMAIL');
  const privateKey = pemFromEnv('GOOGLE_WALLET_SA_PRIVATE_KEY');
  if (!issuerId || !serviceAccountEmail || !privateKey) return null;
  return { issuerId, serviceAccountEmail, privateKey };
}
