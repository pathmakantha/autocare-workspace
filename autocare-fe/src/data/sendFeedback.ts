import axios from 'axios';
import { Platform } from 'react-native';
import apiClient, { API_BASE_URL } from '@/api/client';
import { store } from '@/redux/store';
import appConfig from '../../app.json';

export interface FeedbackInput {
  requestId: string;
  rating: number;
  message: string;
}

/** Sends private app feedback. Rejects unless the server confirms it was stored. */
export async function sendFeedback({ requestId, rating, message }: FeedbackInput) {
  const { auth, settings } = store.getState();
  const body = {
    requestId,
    rating,
    ...(message.trim() ? { message: message.trim() } : {}),
    platform: Platform.OS,
    appVersion: appConfig.expo.version,
    language: settings.language,
  };
  // The server may wait a few seconds for its email provider after storing the feedback.
  const options = { timeout: 20_000 };
  // Guests bypass apiClient so that no leftover session token identifies them.
  if (auth.isGuest) await axios.post(`${API_BASE_URL}/feedback`, body, options);
  else await apiClient.post('/feedback', body, options);
}
