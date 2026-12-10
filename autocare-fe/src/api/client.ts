import axios from 'axios';
import { clearAuthToken, getAuthToken } from '@/utils/secureStorage';

// Point this at your deployed autocare-be instance (or http://localhost:4000 in dev).
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api';

// A session token attached to a plain-HTTP request is readable by anyone on the
// network path. Localhost is exempt because it never leaves the device.
if (!__DEV__ && !API_BASE_URL.startsWith('https://')) {
  throw new Error(
    'EXPO_PUBLIC_API_URL must use https:// in a release build — refusing to send credentials over plaintext HTTP.'
  );
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

apiClient.interceptors.request.use(async (config) => {
  const token = await getAuthToken();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Called when the API reports that the session is no longer valid. Registered from
 * the store side (see src/redux/store.ts) to keep this module free of a circular
 * import back into redux.
 */
let onSessionExpired: (() => void) | null = null;
export function setSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler;
}

/**
 * The server can invalidate a token before it expires — a password reset or a
 * "sign out everywhere" both revoke every existing session. Without this the app
 * would keep the user on a signed-in screen where every request silently fails;
 * instead the stored token is discarded and the user is returned to sign-in.
 */
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status;
    // /auth/me is the startup probe, which already handles its own 401 and must not
    // trigger a logout dispatch before the app has finished restoring state.
    const isStartupProbe = error?.config?.url?.includes('/auth/me');
    if (status === 401 && !isStartupProbe) {
      await clearAuthToken().catch(() => {});
      onSessionExpired?.();
    }
    return Promise.reject(error);
  }
);

export default apiClient;
