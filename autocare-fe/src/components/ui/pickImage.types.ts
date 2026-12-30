export interface PickedFile {
  uri: string;
  base64: string;
  mimeType: string;
  fileName?: string;
}

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export type PickError = 'permission' | 'type' | 'size' | 'count';
/** PDFs are only offered where the platform picker can return them (web for now). */
export interface PickOptions { allowPdf?: boolean }

export function byteLength(base64: string) {
  return Math.floor(base64.length * 3 / 4) - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);
}

export function isHeicSelection(mimeType?: string | null, name?: string | null) {
  return /^image\/(?:hei[cf])(?:-sequence)?$/i.test(mimeType ?? '') || /\.hei[cf]$/i.test(name ?? '');
}

export const PDF_MIME_TYPE = 'application/pdf';

export function isPdfSelection(mimeType?: string | null, name?: string | null) {
  return (mimeType ?? '').toLowerCase() === PDF_MIME_TYPE || /\.pdf$/i.test(name ?? '');
}

/** Base64 of the `%PDF-` file signature, so a renamed file is not stored as a PDF. */
export function hasPdfSignature(base64: string) {
  return base64.startsWith('JVBERi0');
}
