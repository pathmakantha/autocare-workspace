import {
  ALLOWED_IMAGE_TYPES, hasPdfSignature, isHeicSelection, isPdfSelection, MAX_UPLOAD_BYTES, PDF_MIME_TYPE,
  PickedFile, PickError, PickOptions,
} from './pickImage.types';

// Expo's web picker decodes via HTMLImageElement before yielding the file data.
// Start with the actual File so HEIC works in browsers without a native decoder.
function chooseFiles(limit: number, allowPdf: boolean): Promise<File[]> {
  if (typeof document === 'undefined') return Promise.resolve([]);
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = limit > 1;
    input.accept = [...ALLOWED_IMAGE_TYPES, 'image/heif', '.heic', '.heif', ...(allowPdf ? [PDF_MIME_TYPE, '.pdf'] : [])].join(',');
    input.style.display = 'none';
    const finish = (files: File[]) => {
      input.remove();
      resolve(files);
    };
    input.addEventListener('change', () => finish(Array.from(input.files ?? [])), { once: true });
    input.addEventListener('cancel', () => finish([]), { once: true });
    document.body.appendChild(input);
    input.click();
  });
}

export function readDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('No image data'));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function heicToJpeg(file: File) {
  const { heicTo, isHeic } = await import('heic-to/csp');
  if (!await isHeic(file)) throw new Error('Invalid HEIC image');
  return heicTo({ blob: file, type: 'image/jpeg', quality: 0.75 });
}

async function normalize(file: File, allowPdf: boolean): Promise<PickedFile | PickError> {
  try {
    if (!file.size) return 'type';
    if (file.size > MAX_UPLOAD_BYTES) return 'size';
    if (allowPdf && isPdfSelection(file.type, file.name)) {
      const dataUrl = await readDataUrl(file);
      const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      if (!hasPdfSignature(base64)) return 'type';
      return { uri: `data:${PDF_MIME_TYPE};base64,${base64}`, base64, mimeType: PDF_MIME_TYPE, fileName: file.name.slice(0, 255) };
    }

    let blob: Blob = file;
    let mimeType = file.type.toLowerCase();
    if (isHeicSelection(mimeType, file.name)) {
      blob = await heicToJpeg(file);
      mimeType = 'image/jpeg';
    }
    if (!ALLOWED_IMAGE_TYPES.includes(mimeType) || !blob.size) return 'type';
    if (blob.size > MAX_UPLOAD_BYTES) return 'size';
    const dataUrl = await readDataUrl(blob);
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    return { uri: `data:${mimeType};base64,${base64}`, base64, mimeType, fileName: file.name.slice(0, 255) };
  } catch {
    return 'type';
  }
}

export async function pickImages(limit: number, { allowPdf = false }: PickOptions = {}): Promise<(PickedFile | PickError)[]> {
  try {
    const files = await chooseFiles(limit, allowPdf);
    if (files.length > limit) return ['count'];
    const picked: (PickedFile | PickError)[] = [];
    for (const file of files) picked.push(await normalize(file, allowPdf));
    return picked;
  } catch {
    return ['type'];
  }
}

export async function pickImage() {
  return (await pickImages(1))[0] ?? null;
}
