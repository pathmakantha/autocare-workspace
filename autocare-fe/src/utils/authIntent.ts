/**
 * Which tab the sign-in screen opens on. The landing page sets it before the visitor
 * goes through the country question, which swaps navigators and drops route params.
 */
let pending: 'signin' | 'signup' | null = null;

export function setAuthIntent(mode: 'signin' | 'signup') {
  pending = mode;
}

export function takeAuthIntent(): 'signin' | 'signup' | null {
  const m = pending;
  pending = null;
  return m;
}

export function hasAuthIntent(): boolean {
  return pending !== null;
}

// Read once at startup: the navigator rewrites the address as soon as it mounts.
const startPath = typeof window !== 'undefined' && window.location ? window.location.pathname : '/';

/** True when the page was opened at an in-app address (not the root), e.g. a prefilled form link. */
export function openedAtDeepLink(): boolean {
  return startPath !== '/' && !/^\/(sign-in|forgot-password|country|welcome)\b/.test(startPath);
}

/** ?start=signup or ?start=signin on the app's address (links from the marketing site). */
export function startParam(): 'signin' | 'signup' | null {
  if (typeof window === 'undefined' || !window.location) return null;
  const v = new URLSearchParams(window.location.search).get('start');
  return v === 'signup' || v === 'signin' ? v : null;
}

let startHandled = false;
/**
 * Once per page load: the sign-in tab a visitor arriving from a link should land on,
 * ?start= first, then any in-app link opened while signed out (that link opens after).
 */
export function takeStartRedirect(): 'signin' | 'signup' | null {
  if (startHandled) return null;
  startHandled = true;
  return startParam() ?? (openedAtDeepLink() ? 'signup' : null);
}
