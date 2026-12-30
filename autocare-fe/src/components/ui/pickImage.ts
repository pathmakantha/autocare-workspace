import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { ALLOWED_IMAGE_TYPES, byteLength, isHeicSelection, MAX_UPLOAD_BYTES, PickedFile, PickError, PickOptions } from './pickImage.types';

async function normalize(asset: ImagePicker.ImagePickerAsset): Promise<PickedFile | PickError> {
  try {
    // Expo may return JPEG bytes even for an original HEIC asset. Trust the
    // JPEG signature rather than the original filename or reported MIME.
    if (asset.base64?.startsWith('/9j/')) {
      return byteLength(asset.base64) > MAX_UPLOAD_BYTES ? 'size' :
        { uri: asset.uri, base64: asset.base64, mimeType: 'image/jpeg', fileName: asset.fileName?.slice(0, 255) };
    }
    if (isHeicSelection(asset.mimeType, asset.fileName ?? asset.uri)) {
      const converted = await manipulateAsync(asset.uri, [], {
        base64: true, compress: 0.75, format: SaveFormat.JPEG,
      });
      const base64 = converted.base64;
      if (!base64?.startsWith('/9j/')) return 'type';
      return byteLength(base64) > MAX_UPLOAD_BYTES ? 'size' :
        { uri: converted.uri, base64, mimeType: 'image/jpeg', fileName: asset.fileName?.slice(0, 255) };
    }
    const mimeType = asset.mimeType?.toLowerCase() || '';
    if (!asset.base64 || !ALLOWED_IMAGE_TYPES.includes(mimeType)) return 'type';
    if (byteLength(asset.base64) > MAX_UPLOAD_BYTES) return 'size';
    return { uri: asset.uri, base64: asset.base64, mimeType, fileName: asset.fileName?.slice(0, 255) };
  } catch {
    return 'type';
  }
}

// The native image library cannot return PDFs; `allowPdf` is accepted for API parity.
export async function pickImages(limit: number, _options: PickOptions = {}): Promise<(PickedFile | PickError)[]> {
  try {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return ['permission'];
    const result = await ImagePicker.launchImageLibraryAsync({
      base64: true,
      quality: 0.6,
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: limit > 1,
      selectionLimit: limit,
    });
    const files = result.assets ?? [];
    if (files.length > limit) return ['count'];
    const picked: (PickedFile | PickError)[] = [];
    for (const file of files) picked.push(await normalize(file));
    return picked;
  } catch {
    return ['type'];
  }
}

export async function pickImage() {
  return (await pickImages(1))[0] ?? null;
}
