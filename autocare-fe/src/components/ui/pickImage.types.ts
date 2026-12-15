export interface PickedFile {
  uri: string;
  base64: string;
  mimeType: string;
  fileName?: string;
}

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export type PickError = 'permission' | 'type' | 'size' | 'count';

export function byteLength(base64: string) {
  return Math.floor(base64.length * 3 / 4) - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);
}

export function isHeicSelection(mimeType?: string | null, name?: string | null) {
  return /^image\/(?:hei[cf])(?:-sequence)?$/i.test(mimeType ?? '') || /\.hei[cf]$/i.test(name ?? '');
}
