/**
 * Where the public site lives. The privacy policy is a page of it (/<lang>/privacy), so
 * app-store listings and the app link to the same text.
 */
export const SITE_URL = process.env.EXPO_PUBLIC_SITE_URL || 'https://autocare-lk.vercel.app';
export const PRIVACY_POLICY_URL = SITE_URL;
