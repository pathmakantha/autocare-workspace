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
