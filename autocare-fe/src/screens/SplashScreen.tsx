import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BrandIcon } from '@/components/shell/BrandMark';
import { useAppDispatch } from '@/redux/hooks';
import { loginSuccess, setScreen } from '@/redux/slices/authSlice';
import { hydrateSettings } from '@/redux/slices/settingsSlice';
import { setFuelLogs, restoreFuelPassCache } from '@/redux/slices/fuelSlice';
import apiClient from '@/api/client';
import { clearAuthToken, getAuthToken } from '@/utils/secureStorage';
import { FUEL_PASS_STORAGE_KEY, FUEL_STORAGE_KEY, SETTINGS_STORAGE_KEY } from '@/redux/store';
import { enterGuestMode } from '@/data/guestData';
import { useUi } from '@/hooks/useUi';
import { brand, space } from '@/design/tokens';
import { AppText } from '@/components/ui/AppText';

export default function SplashScreen() {
  const dispatch = useAppDispatch();
  const t = useUi();

  useEffect(() => {
    let cancelled = false;

    async function restore() {
      // Read every local cache before dispatching anything. The store persists these keys
      // on each change (store.ts), so the first dispatch would otherwise write the empty
      // initial fuel state over the saved logs and fuel pass QRs before they were read.
      const [settingsRaw, fuelRaw, passRaw] = await Promise.all(
        [SETTINGS_STORAGE_KEY, FUEL_STORAGE_KEY, FUEL_PASS_STORAGE_KEY].map((k) => AsyncStorage.getItem(k).catch(() => null))
      );
      try {
        if (fuelRaw) dispatch(setFuelLogs(JSON.parse(fuelRaw)));
      } catch {
        // corrupt fuel cache — fall back to empty
      }
      try {
        if (passRaw) {
          const cache = JSON.parse(passRaw);
          dispatch(restoreFuelPassCache({
            passes: cache?.version === 2 ? cache.passes ?? {} : cache ?? {},
            passChanges: cache?.version === 2 ? cache.passChanges ?? {} : {},
            importedLegacyPasses: cache?.version === 2 ? cache.importedLegacyPasses ?? {} : {},
          }));
        }
      } catch {
        // corrupt fuel pass cache — the user can import the QR again
      }
      try {
        if (settingsRaw) dispatch(hydrateSettings(JSON.parse(settingsRaw)));
      } catch {
        // corrupt settings cache — fall back to defaults
      }

      const token = await getAuthToken();
      if (token) {
        try {
          const { data } = await apiClient.get('/auth/me');
          if (cancelled) return;
          // Account data is loaded by useAccountData once the user is set.
          dispatch(loginSuccess({ user: data.user, token }));
          return;
        } catch {
          // Token expired, or revoked by a password reset or "sign out everywhere".
          await clearAuthToken();
        }
      }

      if (cancelled) return;
      if (await enterGuestMode(dispatch, { onlyIfSaved: true })) return;
      if (!cancelled) dispatch(setScreen('auth'));
    }

    const minDelay = new Promise((resolve) => setTimeout(resolve, 600));
    Promise.all([restore(), minDelay]).catch(() => {
      if (!cancelled) dispatch(setScreen('auth'));
    });
    return () => {
      cancelled = true;
    };
  }, [dispatch]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: brand.deepNavy, gap: space[4] }}>
      <BrandIcon size={72} />
      <AppText variant="h1" color="#FFFFFF">
        {t.appName}
      </AppText>
      <ActivityIndicator color="#FFFFFF" accessibilityLabel={t.loading} />
    </View>
  );
}
