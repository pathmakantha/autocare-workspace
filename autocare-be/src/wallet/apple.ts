import crypto from 'crypto';
import { PKPass } from 'passkit-generator';
import { AppleWalletConfig } from './config';
import { FuelPassInput, PASS_BACK_NOTE, PASS_COLORS } from './fuelPass';
import { WALLET_IMAGES } from './images';

const hexToRgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};

/** Builds a signed Apple Wallet (.pkpass) generic pass whose barcode is the user's own QR. */
export function buildApplePass(cfg: AppleWalletConfig, input: FuelPassInput): Buffer {
  const isLatin1 = /^[\u0000-ÿ]*$/.test(input.qr);
  const passJson = {
    formatVersion: 1,
    passTypeIdentifier: cfg.passTypeIdentifier,
    teamIdentifier: cfg.teamIdentifier,
    serialNumber: crypto.randomUUID(),
    organizationName: 'AutoCare',
    description: `Fuel Pass QR · ${input.registrationNumber}`,
    logoText: 'Fuel Pass',
    backgroundColor: hexToRgb(PASS_COLORS.background),
    foregroundColor: hexToRgb(PASS_COLORS.foreground),
    labelColor: hexToRgb(PASS_COLORS.label),
    sharingProhibited: true,
    generic: {
      primaryFields: [{ key: 'vehicle', label: 'VEHICLE', value: input.registrationNumber }],
      secondaryFields: [
        ...(input.vehicleName ? [{ key: 'model', label: 'MODEL', value: input.vehicleName }] : []),
        ...(input.quota ? [{ key: 'quota', label: 'QUOTA', value: input.quota }] : []),
      ],
      auxiliaryFields: input.ownerName ? [{ key: 'owner', label: 'OWNER', value: input.ownerName }] : [],
      backFields: [{ key: 'about', label: 'About this pass', value: PASS_BACK_NOTE }],
    },
  };

  const files: Record<string, Buffer> = { 'pass.json': Buffer.from(JSON.stringify(passJson)) };
  for (const name of ['icon.png', 'icon@2x.png', 'icon@3x.png', 'logo.png', 'logo@2x.png']) {
    files[name] = Buffer.from(WALLET_IMAGES[name], 'base64');
  }

  const pass = new PKPass(files, {
    wwdr: cfg.wwdr,
    signerCert: cfg.signerCert,
    signerKey: cfg.signerKey,
    signerKeyPassphrase: cfg.signerKeyPassphrase,
  });
  pass.setBarcodes({
    format: 'PKBarcodeFormatQR',
    message: input.qr,
    messageEncoding: isLatin1 ? 'iso-8859-1' : 'utf-8',
    altText: input.registrationNumber,
  });
  return pass.getAsBuffer();
}
