import '@expo/metro-runtime';
import React, { useCallback, useEffect } from 'react';
import { Provider } from 'react-redux';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreenExpo from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { Roboto_500Medium } from '@expo-google-fonts/roboto';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import {
  NotoSansSinhala_400Regular,
  NotoSansSinhala_500Medium,
  NotoSansSinhala_600SemiBold,
  NotoSansSinhala_700Bold,
} from '@expo-google-fonts/noto-sans-sinhala';
import {
  NotoSansTamil_400Regular,
  NotoSansTamil_500Medium,
  NotoSansTamil_600SemiBold,
  NotoSansTamil_700Bold,
} from '@expo-google-fonts/noto-sans-tamil';
import { store } from '@/redux/store';
import { useIsDark } from '@/hooks/useTheme';
import AppNavigator from '@/navigation/AppNavigator';
import { ToastProvider } from '@/components/ui/Toast';
import { ConfirmProvider } from '@/components/ui/ConfirmDialog';
import { AccountDataProvider } from '@/data/AccountDataContext';
import { startAnalytics } from '@/utils/analytics';

SplashScreenExpo.preventAutoHideAsync().catch(() => {});
startAnalytics();

function AppRoot() {
  const dark = useIsDark();
  return (
    <AccountDataProvider>
      <ToastProvider>
        <ConfirmProvider>
          <StatusBar style={dark ? 'light' : 'dark'} />
          <AppNavigator />
        </ConfirmProvider>
      </ToastProvider>
    </AccountDataProvider>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    NotoSansSinhala_400Regular,
    NotoSansSinhala_500Medium,
    NotoSansSinhala_600SemiBold,
    NotoSansSinhala_700Bold,
    NotoSansTamil_400Regular,
    NotoSansTamil_500Medium,
    NotoSansTamil_600SemiBold,
    NotoSansTamil_700Bold,
    // Google's sign-in button branding calls for Roboto Medium.
    Roboto_500Medium,
    // Screens from before the redesign reference Manrope by name. Registering the same
    // files under those names gives the whole app one typeface without touching them.
    Manrope_600SemiBold: PlusJakartaSans_600SemiBold,
    Manrope_700Bold: PlusJakartaSans_700Bold,
    Manrope_800ExtraBold: PlusJakartaSans_800ExtraBold,
  });

  const onLayout = useCallback(async () => {
    if (fontsLoaded) await SplashScreenExpo.hideAsync();
  }, [fontsLoaded]);

  useEffect(() => {
    onLayout();
  }, [onLayout]);

  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <AppRoot />
      </Provider>
    </SafeAreaProvider>
  );
}
