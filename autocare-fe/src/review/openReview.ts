export type StoreReviewResult = 'requested' | 'opened' | 'unavailable';

interface Store {
  isAvailableAsync(): Promise<boolean>;
  requestReview(): Promise<void>;
  storeUrl(): string | null;
}

/**
 * Opens the native review flow, or the store page when that flow is missing.
 * 'requested' does not mean a window appeared: the stores limit it and do not say.
 */
export async function openReview(store: Store, openURL: (url: string) => Promise<unknown>): Promise<StoreReviewResult> {
  try {
    if (await store.isAvailableAsync()) {
      await store.requestReview();
      return 'requested';
    }
  } catch {
    // For example, an Android phone without Google Play. Try the store page.
  }
  const url = store.storeUrl();
  if (!url) return 'unavailable';
  try {
    await openURL(url);
    return 'opened';
  } catch {
    return 'unavailable';
  }
}
