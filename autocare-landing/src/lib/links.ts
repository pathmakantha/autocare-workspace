import { APP_URL } from './media';

/** Links into the AutoCare web app (same address by default). The app reads ?start= to open sign-up or sign-in. */
export const appLinks = {
  open: (lang: string) => `${APP_URL}/app?lang=${lang}`,
  /** The app opens in the language of the page the visitor came from (first visit only). */
  signUp: (lang: string) => `${APP_URL}/sign-in?start=signup&lang=${lang}`,
  plan: (lang: string) => `${APP_URL}/profile/plan?lang=${lang}`,
  signIn: (lang: string) => `${APP_URL}/sign-in?start=signin&lang=${lang}`,
  /** The add-vehicle form, prefilled. Unknown values are ignored by the app. */
  addVehicle(v: { type: string; brand: string; model: string; mileage: number }) {
    const q = new URLSearchParams({ type: v.type, brand: v.brand, model: v.model, mileage: String(Math.max(0, Math.round(v.mileage))) });
    return `${APP_URL}/vehicles/edit?${q.toString()}`;
  },
};
