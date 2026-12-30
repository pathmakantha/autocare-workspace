/** Native pickers already hand over an image the device can decode. */
export async function decodable(file: File): Promise<Blob> {
  return file;
}
