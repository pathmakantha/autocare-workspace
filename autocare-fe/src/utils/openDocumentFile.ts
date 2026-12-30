import { Platform } from 'react-native';

/** Splits a base64 data URI into its MIME type and bytes, or null if it is not one. */
export function decodeDataUrl(dataUrl: string): { mimeType: string; bytes: Uint8Array } | null {
  const match = /^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/]*={0,2})$/i.exec(dataUrl);
  if (!match) return null;
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return { mimeType: match[1].toLowerCase(), bytes };
}

const OPENABLE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

/** Whether `openDocumentFile` can open a stored file on this platform. */
export const canOpenDocumentFile = Platform.OS === 'web';

/**
 * Opens a stored document in a new browser tab. Browsers block top-level
 * navigation to data: URIs, so the bytes go through a short-lived blob URL.
 * Runs synchronously so the click still counts as a user gesture for popups.
 */
export function openDocumentFile(dataUrl: string): boolean {
  if (!canOpenDocumentFile || typeof window === 'undefined') return false;
  const decoded = decodeDataUrl(dataUrl);
  // Only types the API allows; never hand the browser something it could run as a page.
  if (!decoded || !OPENABLE_TYPES.includes(decoded.mimeType)) return false;
  const url = URL.createObjectURL(new Blob([decoded.bytes], { type: decoded.mimeType }));
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
