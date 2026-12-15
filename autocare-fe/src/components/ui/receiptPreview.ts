export async function prepareReceiptPreview(data: string): Promise<string | null> {
  return /^data:image\/(jpeg|png|webp|heic);base64,/.test(data) ? data : null;
}
