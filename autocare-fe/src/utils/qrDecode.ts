import { scanFromURLAsync } from 'expo-camera';

/**
 * Reads the QR in a screenshot or photo on the device (ML Kit on Android, Vision on
 * iOS). The image is not uploaded anywhere. See qrDecode.web.ts for the browser build.
 */
export async function decodeQrFromImage(uri: string): Promise<string | null> {
  const results = await scanFromURLAsync(uri, ['qr']);
  return results.find((r) => r.data)?.data ?? null;
}
