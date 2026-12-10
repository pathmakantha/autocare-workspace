import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * Storage for the session token.
 *
 * AsyncStorage is a plain, unencrypted file in the app's sandbox: on a rooted or
 * jailbroken device, or via a filesystem backup, the token is readable as text — and
 * it grants full access to the account for its whole lifetime. SecureStore puts it in
 * the iOS Keychain / Android Keystore instead, where it is encrypted at rest and tied
 * to the device.
 *
 * SecureStore has no web implementation, so the Expo web build falls back to
 * AsyncStorage (localStorage). That is a real limitation of the browser target rather
 * than something this module can paper over.
 */
const TOKEN_KEY = 'authToken';
const useSecureStore = Platform.OS !== 'web';

export async function getAuthToken(): Promise<string | null> {
  if (!useSecureStore) return AsyncStorage.getItem(TOKEN_KEY);
  try {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (token) return token;
    // One-time migration for users who signed in before the token moved into the
    // keychain: lift it across, then remove the plaintext copy.
    const legacy = await AsyncStorage.getItem(TOKEN_KEY);
    if (legacy) {
      await SecureStore.setItemAsync(TOKEN_KEY, legacy);
      await AsyncStorage.removeItem(TOKEN_KEY);
      return legacy;
    }
    return null;
  } catch {
    // A keychain read can fail on a locked device; treat it as "not signed in"
    // rather than crashing the app on launch.
    return null;
  }
}

export async function setAuthToken(token: string): Promise<void> {
  if (!useSecureStore) {
    await AsyncStorage.setItem(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token, {
    // The token is only needed while the app is in use, and it should never travel
    // to a new device in an iCloud/iTunes backup.
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  await AsyncStorage.removeItem(TOKEN_KEY);
}

export async function clearAuthToken(): Promise<void> {
  // Always clear both locations: a token left behind in either one would survive
  // sign-out.
  await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
  if (useSecureStore) {
    await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
  }
}
