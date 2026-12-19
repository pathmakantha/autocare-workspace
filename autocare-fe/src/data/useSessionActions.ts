import { useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '@/api/client';
import { useAppDispatch } from '@/redux/hooks';
import { GUEST_DATA_STORAGE_KEY } from '@/redux/store';
import { logout } from '@/redux/slices/authSlice';
import { clearVehicles } from '@/redux/slices/vehicleSlice';
import { clearRecords } from '@/redux/slices/maintenanceSlice';
import { clearDocuments } from '@/redux/slices/documentsSlice';
import { clearReminders } from '@/redux/slices/remindersSlice';
import { clearExpenses } from '@/redux/slices/expensesSlice';
import { clearFuelLogs } from '@/redux/slices/fuelSlice';
import { clearAuthToken } from '@/utils/secureStorage';

/** Sign-out paths. `logout()` runs first so the guest snapshot is not overwritten with empty state. */
export function useSessionActions() {
  const dispatch = useAppDispatch();
  return useMemo(() => {
    const clearLocal = () => {
      dispatch(logout());
      dispatch(clearVehicles());
      dispatch(clearRecords());
      dispatch(clearDocuments());
      dispatch(clearReminders());
      dispatch(clearExpenses());
      dispatch(clearFuelLogs());
    };
    return {
      async signOut() {
        await clearAuthToken();
        clearLocal();
      },
      /** Revokes every token issued for the account (server bumps its token version). */
      async signOutEverywhere() {
        try {
          await apiClient.post('/auth/logout-all');
        } finally {
          await clearAuthToken();
          clearLocal();
        }
      },
      /** Permanently deletes the signed-in account on the server, then this device's copy. */
      async deleteAccount(confirmation: { password?: string; email?: string }) {
        await apiClient.delete('/auth/me', { data: confirmation });
        await clearAuthToken();
        clearLocal();
      },
      /** Guest mode: leaves the saved guest data on the device for next time. */
      leaveGuest() {
        clearLocal();
      },
      async resetGuest() {
        clearLocal();
        await AsyncStorage.removeItem(GUEST_DATA_STORAGE_KEY);
      },
    };
  }, [dispatch]);
}
