import jsQR from 'jsqr';

function loadImage(uri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read that image'));
    img.src = uri;
  });
}

/**
 * Reads the QR in a screenshot or photo, entirely in the browser: the image never leaves
 * the device. Phone screenshots are large and photos of a screen are noisy, so it tries a
 * few sizes (jsQR is most reliable when the code is a few hundred pixels across).
 */
export async function decodeQrFromImage(uri: string): Promise<string | null> {
  const img = await loadImage(uri);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const longest = Math.max(img.naturalWidth, img.naturalHeight);
  const targets = [1200, 800, 1800, 500].map((t) => Math.min(1, t / longest));
  const scales = Array.from(new Set([...targets, 1]));
  for (const scale of scales) {
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.width = w;
    canvas.height = h;
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h);
    const found = jsQR(data.data, w, h, { inversionAttempts: 'attemptBoth' });
    if (found?.data) return found.data;
  }
  return null;
}
