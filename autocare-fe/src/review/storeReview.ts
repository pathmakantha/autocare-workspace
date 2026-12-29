import { Linking } from 'react-native';
import * as StoreReview from 'expo-store-review';
import { openReview } from './openReview';

/** True when this device has the native review flow or a store page set in app.json. */
export const canReviewInStore = () => StoreReview.hasAction().catch(() => false);

/** The store page comes only from ios.appStoreUrl / android.playStoreUrl in app.json. */
export const openStoreReview = () => openReview(StoreReview, (url) => Linking.openURL(url));
