import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { firebaseAuth } from '@/config/firebase';

// Create OAuth 2.0 client IDs in Google Cloud Console (or Firebase Console > Authentication
// > Sign-in method > Google) for each platform you support. Note: iOS/Android sign-in requires
// a custom dev client (expo-auth-session can't complete this flow inside Expo Go).
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const androidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const riyalogWebOrigins = ['https://riyalog.com', 'https://www.riyalog.com', 'https://riyalog.vercel.app'];
const isRiyalogWeb = Platform.OS === 'web' && typeof window !== 'undefined'
  && riyalogWebOrigins.includes(window.location.origin);
if (!isRiyalogWeb) WebBrowser.maybeCompleteAuthSession();
const googleAttemptKey = 'riyalog:google-sign-in';
const googleCallbackPath = '/sign-in';
const googleSignInFailed = 'Google sign-in failed. Please try again.';

function readGoogleCallback(): { idToken?: string } | undefined {
  if (!isRiyalogWeb || window.location.pathname !== googleCallbackPath) return;
  const params = new URLSearchParams(window.location.hash.slice(1));
  if (!params.has('id_token') && !params.has('error')) return;

  // Remove the credential before navigation or rendering can retain the callback URL.
  window.history.replaceState(window.history.state, '', googleCallbackPath);
  try {
    const stored = window.sessionStorage.getItem(googleAttemptKey);
    window.sessionStorage.removeItem(googleAttemptKey);
    const idToken = params.get('id_token');
    if (!stored || !idToken) return {};
    const attempt = JSON.parse(stored);
    if (attempt.state !== params.get('state') || Date.now() - attempt.startedAt > 15 * 60_000) return {};
    const payload = idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    // Firebase verifies the credential signature in the exchange below.
    if (!attempt.nonce || JSON.parse(atob(payload)).nonce !== attempt.nonce) return {};
    return { idToken };
  } catch {
    return {};
  }
}

let webCallback = readGoogleCallback();

// Whether the current platform actually has a client ID configured for it.
// expo-auth-session throws synchronously if the platform-specific client ID is missing,
// so we must know this before calling the hook, not just check the returned `request`.
const isPlatformConfigured = !!firebaseAuth &&
  (Platform.OS === 'web' ? !!webClientId : Platform.OS === 'ios' ? !!iosClientId : !!androidClientId);

interface UseGoogleAuthOptions {
  onIdToken: (idToken: string) => void;
  onError: (message: string) => void;
}

function useConfiguredGoogleAuth({ onIdToken, onError }: UseGoogleAuthOptions) {
  // This hook is selected only when the required platform client ID is configured.
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    iosClientId,
    androidClientId,
    webClientId,
    clientId: webClientId,
    redirectUri: isRiyalogWeb ? `${window.location.origin}${googleCallbackPath}` : undefined,
  });

  useEffect(() => {
    const callback = webCallback;
    webCallback = undefined;
    const idToken = callback?.idToken ?? (response?.type === 'success' ? response.params.id_token : undefined);
    if (idToken && firebaseAuth) {
      const credential = GoogleAuthProvider.credential(idToken);
      signInWithCredential(firebaseAuth, credential)
        .then((result) => result.user.getIdToken())
        .then(onIdToken)
        .catch(() => onError(googleSignInFailed));
    } else if (callback || response?.type === 'error') {
      onError(googleSignInFailed);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response]);

  return {
    isReady: !!request && isPlatformConfigured,
    isPlatformConfigured,
    promptGoogleSignIn: async () => {
      if (!isRiyalogWeb) return promptAsync();
      if (!request?.url) return;
      try {
        // Use a same-tab redirect so completion does not depend on a popup opener.
        const url = new URL(request.url);
        window.sessionStorage.setItem(googleAttemptKey, JSON.stringify({
          state: request.state,
          nonce: url.searchParams.get('nonce'),
          startedAt: Date.now(),
        }));
        window.location.assign(url.href);
      } catch {
        onError(googleSignInFailed);
      }
    },
  };
}

// Select the implementation once at module load; an unconfigured build does
// not call the Expo Google hook, which requires a client ID.
export const useGoogleAuth = isPlatformConfigured
  ? useConfiguredGoogleAuth
  : (_options: UseGoogleAuthOptions) => ({
      isReady: false,
      isPlatformConfigured: false,
      promptGoogleSignIn: async () => undefined,
    });
