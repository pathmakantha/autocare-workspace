import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppDispatch } from '@/redux/store';
import { GUEST_DATA_STORAGE_KEY } from '@/redux/store';
import { continueAsGuest, updateProfileLocal } from '@/redux/slices/authSlice';
import { setVehicles } from '@/redux/slices/vehicleSlice';
import { setRecords } from '@/redux/slices/maintenanceSlice';
import { setDocuments } from '@/redux/slices/documentsSlice';
import { setReminders } from '@/redux/slices/remindersSlice';
import { setExpenses } from '@/redux/slices/expensesSlice';

/**
 * Enters guest mode with whatever was saved on this device last time.
 * `onlyIfSaved` is for app start: stay on the sign-in screen when there is nothing saved.
 * Returns true when guest mode was entered.
 */
export async function enterGuestMode(dispatch: AppDispatch, { onlyIfSaved = false } = {}): Promise<boolean> {
  let saved: any = null;
  try {
    const raw = await AsyncStorage.getItem(GUEST_DATA_STORAGE_KEY);
    saved = raw ? JSON.parse(raw) : null;
  } catch {
    saved = null; // corrupt cache: start fresh
  }
  if (!saved && onlyIfSaved) return false;
  dispatch(continueAsGuest());
  if (saved?.profile) dispatch(updateProfileLocal(saved.profile));
  dispatch(setVehicles(saved?.vehicles ?? []));
  dispatch(setRecords(saved?.records ?? []));
  dispatch(setDocuments(saved?.documents ?? []));
  dispatch(setReminders(saved?.reminders ?? []));
  dispatch(setExpenses(saved?.expenses ?? []));
  return true;
}
