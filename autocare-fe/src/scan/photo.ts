import * as Picker from 'expo-image-picker';
import * as Files from 'expo-file-system';
import { manipulateAsync, SaveFormat, type Action } from 'expo-image-manipulator';
import { Platform } from 'react-native';
import { isHeicSelection } from '../components/ui/pickImage.types';
import { decodable } from './decodable';

export type Photo = { uri: string; base64: string; width: number; height: number };
export type Crop = { originX: number; originY: number; width: number; height: number };

async function discardCopy(uri: string) {
  if (Platform.OS !== 'web' && Files.cacheDirectory && uri.startsWith(Files.cacheDirectory)) {
    await Files.deleteAsync(uri, { idempotent: true }).catch(() => {});
  }
}

// Re-encode to discard source metadata. Keep only the in-memory JPEG, never a
// gallery path, navigation parameter or persisted OCR draft.
async function normalize(uri: string, actions: Action[]): Promise<Photo> {
  const result = await manipulateAsync(uri, actions, { format: SaveFormat.JPEG, compress: 0.89, base64: true });
  await discardCopy(result.uri);
  if (!result.base64 || result.base64.length > 3_860_000) throw Error('size');
  return { ...result, base64: result.base64, uri: 'data:image/jpeg;base64,' + result.base64 };
}

export async function transform(photo: Photo, crop?: Crop) {
  const actions: Action[] = crop ? [{ crop }] : [{ rotate: 90 }];
  if (Platform.OS === 'web') return normalize(photo.uri, actions);
  const temp = Files.cacheDirectory + 'scan-' + Date.now() + '.jpg';
  try {
    await Files.writeAsStringAsync(temp, photo.base64, { encoding: Files.EncodingType.Base64 });
    return await normalize(temp, actions);
  } finally {
    await discardCopy(temp);
  }
}

async function chooseWeb(camera: boolean): Promise<Photo | null> {
  const file = await new Promise<File | undefined>((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif';
    if (camera) input.setAttribute('capture', 'environment');
    input.hidden = true;
    document.body.appendChild(input);
    const finish = () => {
      window.removeEventListener('focus', onReturn);
      const file = input.files?.[0];
      input.remove();
      resolve(file);
    };
    // Older mobile browsers omit the cancel event. Let the change event arrive
    // first when returning from the OS camera or photo library.
    const onReturn = () => window.setTimeout(finish, 1000);
    input.onchange = finish;
    input.oncancel = finish;
    window.addEventListener('focus', onReturn, { once: true });
    try {
      input.click();
    } catch {
      finish();
    }
  });
  if (!file) return null;
  const readable = /^image\/(?:jpeg|png|webp)$/i.test(file.type) || isHeicSelection(file.type.toLowerCase(), file.name);
  if (file.size > 16 * 1024 * 1024 || !readable) throw Error('size');
  const uri = URL.createObjectURL(await decodable(file));
  try {
    const img = new Image();
    img.src = uri;
    await img.decode();
    const { naturalWidth: w, naturalHeight: h } = img;
    const scale = imageScale(w, h);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/jpeg', 0.89);
    if (data.length > 3_860_000 || !data.startsWith('data:image/jpeg;base64,')) throw Error('size');
    return { uri: data, base64: data.split(',')[1], width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(uri);
  }
}

function imageScale(w: number, h: number) {
  if (w < 1 || h < 1 || w * h > 55_000_000) throw Error('size');
  return Math.min(1, 2000 / Math.max(w, h));
}

export async function choosePhoto(camera: boolean) {
  if (Platform.OS === 'web') return chooseWeb(camera);
  if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) throw Error('permission');
  const open = camera ? Picker.launchCameraAsync : Picker.launchImageLibraryAsync;
  const result = await open({ mediaTypes: Picker.MediaTypeOptions.Images, allowsEditing: false, quality: 1 });
  if (result.canceled) return null;
  const asset = result.assets[0];
  try {
    const scale = imageScale(asset.width, asset.height);
    return await normalize(asset.uri, scale < 1 ? [{ resize: { width: Math.round(asset.width * scale) } }] : []);
  } finally {
    await discardCopy(asset.uri);
  }
}
