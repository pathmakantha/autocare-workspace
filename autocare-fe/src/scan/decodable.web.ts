import { heicToJpeg } from '@/components/ui/pickImage.web';
import { isHeicSelection } from '@/components/ui/pickImage.types';

/** Chrome, Edge and Firefox cannot decode HEIC, the default iPhone photo format. */
export async function decodable(file: File): Promise<Blob> {
  return isHeicSelection(file.type.toLowerCase(), file.name) ? heicToJpeg(file) : file;
}
