import { heicToJpeg, readDataUrl } from './pickImage.web';

export async function prepareReceiptPreview(data: string): Promise<string | null> {
  if (/^data:image\/(jpeg|png|webp);base64,/.test(data)) return data;
  if (!/^data:image\/heic;base64,/.test(data)) return null;
  const heic = await (await fetch(data)).blob();
  return readDataUrl(await heicToJpeg(new File([heic], 'receipt.heic', { type: 'image/heic' })));
}
