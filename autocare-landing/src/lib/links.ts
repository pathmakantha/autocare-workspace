import { APP_URL } from './media';

/** Links into the AutoCare web app. The app reads ?start= to open sign-up or sign-in. */
export const appLinks = {
  signUp: `${APP_URL}/?start=signup`,
  signIn: `${APP_URL}/?start=signin`,
  /** The add-vehicle form, prefilled. Unknown values are ignored by the app. */
  addVehicle(v: { type: string; brand: string; model: string; mileage: number }) {
    const q = new URLSearchParams({ type: v.type, brand: v.brand, model: v.model, mileage: String(Math.max(0, Math.round(v.mileage))) });
    return `${APP_URL}/vehicles/edit?${q.toString()}`;
  },
};
