import AsyncStorage from '@react-native-async-storage/async-storage';
import { createReviewPrompt } from './promptPolicy';

const REVIEW_PROMPT_STORAGE_KEY = 'autocare:reviewPrompt';

/** Kept per device, not per account: it only limits how often this device shows the prompt. */
export const reviewPrompt = createReviewPrompt({
  read: () => AsyncStorage.getItem(REVIEW_PROMPT_STORAGE_KEY),
  write: (value) => AsyncStorage.setItem(REVIEW_PROMPT_STORAGE_KEY, value),
});
