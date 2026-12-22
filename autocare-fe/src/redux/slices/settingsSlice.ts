import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Lang } from '@/i18n/translations';

export type PermissionKey = 'notifications' | 'location' | 'camera' | 'storage';
export type Plan = 'free' | 'family' | 'business';
/** How many vehicles each plan holds. */
export const PLAN_LIMITS: Record<Plan, number> = { free: 1, family: 3, business: 10 };
export type DistanceUnit = 'km' | 'mi';
export type Currency = 'LKR' | 'INR' | 'RUB' | 'USD' | 'EUR';
export type Region = 'LK' | 'IN' | 'RU' | 'OTHER';
export type ThemeMode = 'light' | 'dark' | 'system';
type BooleanSettingKey = 'emailReminders' | 'thirtyDays' | 'fourteenDays' | 'sevenDays' | 'oneDay' | 'pushEnabled' | 'darkMode' | 'privacyMode';

/** Settings that belong to the account and follow it to every device. Theme, privacy
 * mode and permissions stay per device on purpose. */
export const SYNCED_SETTING_KEYS = ['primaryVehicleId', 'plan', 'region', 'currency', 'distanceUnit', 'language', 'emailReminders', 'thirtyDays', 'fourteenDays', 'sevenDays', 'oneDay'] as const;
export type SyncedSettingKey = (typeof SYNCED_SETTING_KEYS)[number];

interface SettingsState {
  emailReminders: boolean;
  emailRemindersAvailable: boolean;
  thirtyDays: boolean;
  fourteenDays: boolean;
  sevenDays: boolean;
  oneDay: boolean;
  pushEnabled: boolean;
  /** Legacy flag kept so settings saved by older builds still hydrate; themeMode wins. */
  darkMode: boolean;
  themeMode: ThemeMode;
  privacyMode: boolean;
  language: Lang;
  permissions: Record<PermissionKey, boolean>;
  plan: Plan;
  distanceUnit: DistanceUnit;
  currency: Currency;
  region: Region;
  /** False until the country picker has been answered — it gates app entry. */
  onboarded: boolean;
  /** The vehicle shown first everywhere (Home, lists, default pickers). Null = newest. */
  primaryVehicleId: string | null;
}

const initialState: SettingsState = {
  emailReminders: false,
  emailRemindersAvailable: false,
  thirtyDays: true,
  fourteenDays: true,
  sevenDays: true,
  oneDay: true,
  pushEnabled: true,
  darkMode: false,
  themeMode: 'system',
  privacyMode: true,
  language: 'en',
  permissions: { notifications: true, location: true, camera: false, storage: true },
  plan: 'free',
  distanceUnit: 'km',
  currency: 'LKR',
  region: 'LK',
  onboarded: false,
  primaryVehicleId: null,
};

const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    toggleSetting(state, action: PayloadAction<BooleanSettingKey>) {
      state[action.payload] = !state[action.payload];
    },
    setThemeMode(state, action: PayloadAction<ThemeMode>) {
      state.themeMode = action.payload;
      state.darkMode = action.payload === 'dark';
    },
    setLanguage(state, action: PayloadAction<Lang>) {
      state.language = action.payload;
    },
    togglePermission(state, action: PayloadAction<PermissionKey>) {
      state.permissions[action.payload] = !state.permissions[action.payload];
    },
    setPlan(state, action: PayloadAction<Plan>) {
      state.plan = action.payload;
    },
    setDistanceUnit(state, action: PayloadAction<DistanceUnit>) {
      state.distanceUnit = action.payload;
    },
    setCurrency(state, action: PayloadAction<Currency>) {
      state.currency = action.payload;
    },
    setRegion(state, action: PayloadAction<Region>) {
      state.region = action.payload;
    },
    // Picking a country is one decision with several consequences: it sets the region
    // (which drives emergency numbers and which country-specific features exist) plus
    // the money and distance defaults. `language` is only passed during first-run
    // onboarding — changing country later must not override a language the user chose.
    applyCountry(
      state,
      action: PayloadAction<{
        region: Region;
        currency: Currency;
        distanceUnit: DistanceUnit;
        language?: Lang;
      }>
    ) {
      state.region = action.payload.region;
      state.currency = action.payload.currency;
      state.distanceUnit = action.payload.distanceUnit;
      if (action.payload.language) state.language = action.payload.language;
      state.onboarded = true;
    },
    setPrimaryVehicle(state, action: PayloadAction<string | null>) {
      state.primaryVehicleId = action.payload;
    },
    /** Account-wide choices loaded from the server (see data/useAccountSync.ts). */
    setEmailRemindersAvailable(state, action: PayloadAction<boolean>) {
      state.emailRemindersAvailable = action.payload;
    },
    applyPreferences(state, action: PayloadAction<Partial<Pick<SettingsState, SyncedSettingKey>>>) {
      for (const k of SYNCED_SETTING_KEYS) {
        const v = action.payload[k];
        if (v !== undefined) (state as Record<string, unknown>)[k] = v;
      }
    },
    hydrateSettings(state, action: PayloadAction<Partial<SettingsState>>) {
      const saved = action.payload;
      // Builds before themeMode existed only stored the darkMode boolean.
      const themeMode: ThemeMode = saved.themeMode ?? (saved.darkMode ? 'dark' : 'system');
      // Plans were renamed: Pro became Family and Fleet became Business.
      const legacyPlan = saved.plan as string | undefined;
      const plan: Plan = legacyPlan === 'pro' ? 'family' : legacyPlan === 'fleet' ? 'business' : legacyPlan === 'family' || legacyPlan === 'business' ? legacyPlan : 'free';
      return { ...initialState, ...saved, themeMode, plan };
    },
  },
});

export const {
  toggleSetting,
  setThemeMode,
  setLanguage,
  togglePermission,
  setPlan,
  applyPreferences,
  setEmailRemindersAvailable,
  setDistanceUnit,
  setCurrency,
  setRegion,
  applyCountry,
  hydrateSettings,
  setPrimaryVehicle,
} = settingsSlice.actions;
export default settingsSlice.reducer;
