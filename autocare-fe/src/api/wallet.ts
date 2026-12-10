import { Linking, Platform } from 'react-native';
import apiClient, { API_BASE_URL } from './client';

export interface WalletPassDetails {
  /** The exact text decoded from the user's official fuel pass QR. */
  qr: string;
  registrationNumber: string;
  vehicleName?: string | null;
  quota?: string | null;
}

export interface WalletStatus {
  apple: boolean;
  google: boolean;
}

export async function fetchWalletStatus(): Promise<WalletStatus> {
  const { data } = await apiClient.get<WalletStatus>('/wallet/status');
  return { apple: !!data?.apple, google: !!data?.google };
}

/** Whether this build can hand a .pkpass to Apple Wallet. Native iOS needs a file-sharing step that is not built yet. */
export const canAddToAppleWallet = Platform.OS === 'web';

/**
 * Opens the signed pass. Safari only shows "Add to Apple Wallet" for a pass that arrives
 * from a real page navigation, so this submits a form instead of calling fetch(). A form
 * post also keeps the QR text out of the URL (and out of server and proxy logs).
 */
export function addToAppleWallet(details: WalletPassDetails) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    throw new Error('Apple Wallet is available from the web app for now');
  }
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = `${API_BASE_URL}/wallet/apple`;
  form.style.display = 'none';
  Object.entries(details).forEach(([name, value]) => {
    if (value == null || value === '') return;
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = String(value);
    form.appendChild(input);
  });
  document.body.appendChild(form);
  form.submit();
  form.remove();
}

/** Gets a signed "Save to Google Wallet" link and opens it. */
export async function addToGoogleWallet(details: WalletPassDetails) {
  const { data } = await apiClient.post<{ saveUrl: string }>('/wallet/google', details);
  if (!data?.saveUrl?.startsWith('https://pay.google.com/')) throw new Error('Unexpected response');
  if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.assign(data.saveUrl);
  else await Linking.openURL(data.saveUrl);
}
