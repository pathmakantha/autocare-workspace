import { Request, Response } from 'express';
import { ApiError } from '../middleware/error.middleware';
import { appleWalletConfig, googleWalletConfig } from '../wallet/config';
import { fuelPassSchema, FuelPassInput } from '../wallet/fuelPass';
import { buildApplePass } from '../wallet/apple';
import { buildGoogleSaveUrl } from '../wallet/google';
import { WALLET_IMAGES } from '../wallet/images';

function parse(body: unknown): FuelPassInput {
  const result = fuelPassSchema.safeParse(body);
  if (!result.success) throw new ApiError(400, 'Invalid fuel pass details');
  return result.data;
}

// Responses carry the user's QR: no shared cache may keep a copy.
const noStore = (res: Response) => res.set('Cache-Control', 'no-store, private');

/** GET /api/wallet/status — which wallets this deployment can issue passes for. */
export function walletStatus(_req: Request, res: Response) {
  res.json({ apple: appleWalletConfig() !== null, google: googleWalletConfig() !== null });
}

/**
 * POST /api/wallet/apple — returns the signed .pkpass.
 * Accepts JSON (native app) or a form post (web), because Safari only offers
 * "Add to Apple Wallet" for a pass it receives from a real navigation, not from fetch().
 */
export async function createApplePass(req: Request, res: Response) {
  const cfg = appleWalletConfig();
  if (!cfg) throw new ApiError(503, 'Apple Wallet passes are not set up on this server yet');
  const input = parse(req.body);
  let pass: Buffer;
  try {
    pass = buildApplePass(cfg, input);
  } catch (err) {
    // Almost always a certificate/key problem; the detail stays in the log, not the response.
    console.error('[wallet] Apple pass signing failed:', (err as Error).message);
    throw new ApiError(500, 'Could not sign the Apple Wallet pass');
  }
  noStore(res);
  res.set('Content-Type', 'application/vnd.apple.pkpass');
  res.set('Content-Disposition', 'attachment; filename="fuel-pass.pkpass"');
  res.send(pass);
}

/** POST /api/wallet/google — returns { saveUrl } for a "Save to Google Wallet" redirect. */
export async function createGooglePass(req: Request, res: Response) {
  const cfg = googleWalletConfig();
  if (!cfg) throw new ApiError(503, 'Google Wallet passes are not set up on this server yet');
  const input = parse(req.body);
  const logoUrl = `${req.protocol}://${req.get('host')}/api/wallet/assets/logo.png`;
  noStore(res);
  res.json({ saveUrl: buildGoogleSaveUrl(cfg, input, logoUrl.startsWith('https://') ? logoUrl : undefined) });
}

/** GET /api/wallet/assets/logo.png — the round logo Google fetches for the pass. */
export function walletLogo(_req: Request, res: Response) {
  res.set('Content-Type', 'image/png');
  res.set('Cache-Control', 'public, max-age=86400');
  // Google's image fetcher is cross-site; let it load this one public image.
  res.set('Cross-Origin-Resource-Policy', 'cross-origin');
  res.send(Buffer.from(WALLET_IMAGES['google-logo.png'], 'base64'));
}
