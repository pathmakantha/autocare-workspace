/**
 * The user's own official National Fuel Pass QR for one vehicle, as decoded on the
 * device from a screenshot or a camera photo. `qr` is the decoded text, never generated.
 */
export interface FuelPassQr {
  vehicleId: string;
  qr: string;
  importedAt: string; // ISO timestamp
}
