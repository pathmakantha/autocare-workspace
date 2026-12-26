import { createGuestStorage } from '@/data/guestStorage';
import { configureStore } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';
import authReducer, { logout } from './slices/authSlice';
import { setSessionExpiredHandler } from '@/api/client';
import vehicleReducer from './slices/vehicleSlice';
import maintenanceReducer from './slices/maintenanceSlice';
import documentsReducer from './slices/documentsSlice';
import settingsReducer from './slices/settingsSlice';
import fuelReducer from './slices/fuelSlice';
import remindersReducer from './slices/remindersSlice';
import expensesReducer from './slices/expensesSlice';

export const SETTINGS_STORAGE_KEY = 'autocare:settings';
export const GUEST_DATA_STORAGE_KEY = 'autocare:guestData';
export const FUEL_STORAGE_KEY = 'autocare:fuelLogs';
export const FUEL_PASS_STORAGE_KEY = 'autocare:fuelPasses';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    vehicles: vehicleReducer,
    maintenance: maintenanceReducer,
    documents: documentsReducer,
    settings: settingsReducer,
    fuel: fuelReducer,
    reminders: remindersReducer,
    expenses: expensesReducer,
  },
});

// A 401 from the API means the session was revoked or expired server-side (password
// reset, "sign out everywhere", deleted account). Drop straight back to the auth
// screen rather than leaving the user on a signed-in UI where nothing loads.
setSessionExpiredHandler(() => {
  if (store.getState().auth.isAuthenticated) store.dispatch(logout());
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Guest-mode data has no backend account to live in, so persist it (and notification
// settings, which have no backend model at all) to AsyncStorage on every relevant change.
let lastSettingsSnapshot: string | null = null;
export const guestStorage = createGuestStorage({
  read: () => AsyncStorage.getItem(GUEST_DATA_STORAGE_KEY),
  write: value => AsyncStorage.setItem(GUEST_DATA_STORAGE_KEY, value),
  remove: () => AsyncStorage.removeItem(GUEST_DATA_STORAGE_KEY),
});
let lastFuelSnapshot: string | null = null;
let lastFuelPassSnapshot: string | null = null;

store.subscribe(() => {
  const state = store.getState();

  const settingsSnapshot = JSON.stringify({ ...state.settings, emailRemindersAvailable: false });
  if (settingsSnapshot !== lastSettingsSnapshot) {
    lastSettingsSnapshot = settingsSnapshot;
    AsyncStorage.setItem(SETTINGS_STORAGE_KEY, settingsSnapshot).catch(() => {});
  }

  // Fuel fills and QRs are cached on the device for everyone; signed-in accounts also
  // save them to the server (data/useAccountSync.ts).
  const fuelSnapshot = JSON.stringify(state.fuel.logs);
  if (fuelSnapshot !== lastFuelSnapshot) {
    lastFuelSnapshot = fuelSnapshot;
    AsyncStorage.setItem(FUEL_STORAGE_KEY, fuelSnapshot).catch(() => {});
  }

  const fuelPassSnapshot = JSON.stringify({
    version: 2,
    passes: state.fuel.passes,
    passChanges: state.fuel.passChanges,
    importedLegacyPasses: state.fuel.importedLegacyPasses,
  });
  if (fuelPassSnapshot !== lastFuelPassSnapshot) {
    lastFuelPassSnapshot = fuelPassSnapshot;
    AsyncStorage.setItem(FUEL_PASS_STORAGE_KEY, fuelPassSnapshot).catch(() => {});
  }

  if (state.auth.isGuest) {
    // Guest documents carry their image as base64 (see documentsSlice), so this snapshot
    // can get large with a few scanned documents. AsyncStorage has a per-item size ceiling
    // (a few MB) — fine for guest mode's 1-vehicle cap today, but compress images before
    // storing if that ever becomes a real limit.
    const guestSnapshot = JSON.stringify({
      vehicles: state.vehicles.vehicles,
      records: state.maintenance.records,
      documents: state.documents.documents,
      reminders: state.reminders.reminders,
      expenses: state.expenses.expenses,
      profile: state.auth.user,
    });
    void guestStorage.save(guestSnapshot);
  }
});
