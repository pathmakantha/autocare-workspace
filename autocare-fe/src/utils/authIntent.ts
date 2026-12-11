/**
 * Which tab the sign-in screen opens on. Set at startup from the website's links, before
 * the visitor goes through the country question, which swaps navigators and drops route params.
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
const startSearch = typeof window !== 'undefined' && window.location ? window.location.search : '';

/** True when the page was opened at an in-app address (not the root), e.g. a prefilled form link. */
export function openedAtDeepLink(): boolean {
  return startPath !== '/' && !/^\/(home|sign-in|forgot-password|country|welcome)\b/.test(startPath);
}

/** ?start=signup or ?start=signin on the app's address (links from the marketing site). */
export function startParam(): 'signin' | 'signup' | null {
  const v = new URLSearchParams(startSearch).get('start');
  return v === 'signup' || v === 'signin' ? v : null;
}

/** ?lang=en|si|ta on a link from the website: the language the visitor was reading. */
export function startLang(): 'en' | 'si' | 'ta' | null {
  const v = new URLSearchParams(startSearch).get('lang');
  return v === 'en' || v === 'si' || v === 'ta' ? v : null;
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
