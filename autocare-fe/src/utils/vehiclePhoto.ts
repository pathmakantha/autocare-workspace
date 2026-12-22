import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

/** Server cap is 350 KB (autocare-be vehicle.controller.ts); stay under it with room to spare. */
const MAX_BYTES = 320 * 1024;

/**
 * Lets the person choose a photo, then shrinks it to a 720 px wide JPEG on the device,
 * so a phone camera picture of several megabytes is stored as roughly 50–120 KB.
 * Returns a data URI, 'permission' when access was refused, or null when cancelled.
 */
export async function pickVehiclePhoto(): Promise<string | 'permission' | 'tooLarge' | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return 'permission';
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsEditing: true,
    aspect: [16, 10],
    quality: 1,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  for (const [width, compress] of [
    [720, 0.72],
    [600, 0.6],
    [480, 0.5],
  ] as const) {
    const out = await manipulateAsync(asset.uri, asset.width > width ? [{ resize: { width } }] : [], {
      compress,
      format: SaveFormat.JPEG,
      base64: true,
    });
    if (out.base64 && Math.floor((out.base64.length * 3) / 4) <= MAX_BYTES) return `data:image/jpeg;base64,${out.base64}`;
  }
  return 'tooLarge';
}
