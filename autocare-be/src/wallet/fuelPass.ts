import { z } from 'zod';

/**
 * What a wallet pass is built from. `qr` is the exact text decoded from the user's own
 * official National Fuel Pass QR, on the device. The API never invents or alters it:
 * it is copied into the pass barcode byte for byte, and never stored or logged.
 */
export const fuelPassSchema = z.object({
  // Real fuel pass QRs are short tokens; 1000 chars leaves plenty of room while keeping
  // the barcode scannable and stopping the endpoint being used to mint arbitrary passes.
  qr: z.string().min(1).max(1000).refine((v) => !/[\u0000-\u001f\u007f]/.test(v), 'QR content has control characters'),
  registrationNumber: z.string().trim().min(1).max(20),
  vehicleName: z.string().trim().max(60).optional().nullable(),
  ownerName: z.string().trim().max(60).optional().nullable(),
  quota: z.string().trim().max(40).optional().nullable(),
});

export type FuelPassInput = z.infer<typeof fuelPassSchema>;

export const PASS_COLORS = {
  background: '#123B63',
  foreground: '#FFFFFF',
  label: '#B9CCE0',
} as const;

export const PASS_BACK_NOTE =
  'This pass carries the QR code you imported from your official National Fuel Pass. ' +
  'AutoCare did not issue it and cannot change your quota. If you re-register your ' +
  'vehicle or get a new QR, import it again in AutoCare and add the new pass.';
