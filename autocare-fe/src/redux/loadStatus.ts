/**
 * 'unavailable' means the server answered 404 for a list endpoint that only newer API
 * versions have (reminders, expenses, account-wide records). The UI says so honestly
 * instead of showing an endless error/retry loop.
 */
export type LoadStatus = 'idle' | 'loading' | 'ready' | 'failed' | 'unavailable';

export function statusFromError(error: { message?: string } | undefined): LoadStatus {
  return error?.message?.includes('404') ? 'unavailable' : 'failed';
}
