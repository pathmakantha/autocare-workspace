import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { GoogleWalletConfig } from './config';
import { FuelPassInput, PASS_BACK_NOTE, PASS_COLORS } from './fuelPass';

const CLASS_SUFFIX = 'autocare_fuel_pass';
const localized = (value: string) => ({ defaultValue: { language: 'en-US', value } });

/**
 * Builds a "Save to Google Wallet" link. The class and object travel inside the signed
 * JWT, so nothing has to be created through the Wallet REST API first and no Google
 * client library is needed: Google creates the class on first save and the object with it.
 */
export function buildGoogleSaveUrl(cfg: GoogleWalletConfig, input: FuelPassInput, logoUrl?: string): string {
  const classId = `${cfg.issuerId}.${CLASS_SUFFIX}`;
  const objectId = `${cfg.issuerId}.fp_${crypto.randomUUID().replace(/-/g, '')}`;

  const textModules = [
    ...(input.vehicleName ? [{ id: 'model', header: 'Model', body: input.vehicleName }] : []),
    ...(input.quota ? [{ id: 'quota', header: 'Quota', body: input.quota }] : []),
    ...(input.ownerName ? [{ id: 'owner', header: 'Owner', body: input.ownerName }] : []),
    { id: 'about', header: 'About this pass', body: PASS_BACK_NOTE },
  ];

  const genericObject = {
    id: objectId,
    classId,
    state: 'ACTIVE',
    cardTitle: localized('AutoCare · Fuel Pass'),
    subheader: localized('Vehicle'),
    header: localized(input.registrationNumber),
    hexBackgroundColor: PASS_COLORS.background,
    ...(logoUrl ? { logo: { sourceUri: { uri: logoUrl }, contentDescription: localized('AutoCare') } } : {}),
    barcode: { type: 'QR_CODE', value: input.qr, alternateText: input.registrationNumber },
    textModulesData: textModules,
  };

  const token = jwt.sign(
    {
      iss: cfg.serviceAccountEmail,
      aud: 'google',
      typ: 'savetowallet',
      payload: { genericClasses: [{ id: classId }], genericObjects: [genericObject] },
    },
    cfg.privateKey,
    { algorithm: 'RS256' }
  );
  return `https://pay.google.com/gp/v/save/${token}`;
}
