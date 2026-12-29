import React, { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme, LinkingOptions, getStateFromPath } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAppSelector } from '@/redux/hooks';
import { useTheme } from '@/hooks/useTheme';
import { RootStackParamList } from './types';
import { navigationRef } from './navigationRef';
import { CurrentRouteProvider, RouteName } from '@/components/shell/RouteContext';
import { AppShell } from '@/components/shell/AppShell';
import { setAuthIntent, takeStartRedirect } from '@/utils/authIntent';

import SplashScreen from '@/screens/SplashScreen';
import CountryScreen from '@/screens/CountryScreen';
import AuthScreen from '@/screens/AuthScreen';
import ForgotPasswordScreen from '@/screens/ForgotPasswordScreen';
import VerifyCodeScreen from '@/screens/VerifyCodeScreen';
import ResetPasswordScreen from '@/screens/ResetPasswordScreen';
import SetPasswordScreen from '@/screens/SetPasswordScreen';
import HomeScreen from '@/screens/HomeScreen';
import VehiclesScreen from '@/screens/VehiclesScreen';
import VehicleDetailScreen from '@/screens/VehicleDetailScreen';
import VehicleFormScreen from '@/screens/VehicleFormScreen';
import ScanScreen from '@/screens/ScanScreen';
import ServiceFormScreen from '@/screens/ServiceFormScreen';
import RemindersScreen from '@/screens/RemindersScreen';
import ReminderFormScreen from '@/screens/ReminderFormScreen';
import ExpensesScreen from '@/screens/ExpensesScreen';
import ExpenseFormScreen from '@/screens/ExpenseFormScreen';
import DocumentsScreen from '@/screens/DocumentsScreen';
import AddDocumentScreen from '@/screens/AddDocumentScreen';
import ProfileScreen from '@/screens/ProfileScreen';
import InsuranceCardScreen from '@/screens/InsuranceCardScreen';
import FuelPassScreen from '@/screens/FuelPassScreen';
import EditProfileScreen from '@/screens/EditProfileScreen';
import PermissionsScreen from '@/screens/PermissionsScreen';
import SubscriptionScreen from '@/screens/SubscriptionScreen';
import EmergencyScreen from '@/screens/EmergencyScreen';
import WelcomeScreen from '@/screens/WelcomeScreen';
import NotificationsScreen from '@/screens/NotificationsScreen';
import HelpScreen from '@/screens/HelpScreen';
import FeedbackScreen from '@/screens/FeedbackScreen';
import AdminDashboardScreen from '@/screens/AdminDashboardScreen';
import PrivacyScreen from '@/screens/PrivacyScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

/** Readable web URLs; on native these also power deep links (autocare://vehicles/…). */
const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['autocare://'],
  config: {
    screens: {
      // The site's root is the public website (served next to the app); the app starts here.
      Home: 'home',
      Vehicles: 'vehicles',
      VehicleForm: 'vehicles/edit/:vehicleId?',
      VehicleDetail: 'vehicles/:vehicleId',
      Scan: 'scan',
      ServiceForm: 'service/new',
      Reminders: 'reminders',
      ReminderForm: 'reminders/new',
      Expenses: 'expenses',
      ExpenseForm: 'expenses/new',
      Documents: 'documents',
      AddDocument: 'documents/new/:vehicleId',
      Profile: 'profile',
      EditProfile: 'profile/edit',
      Permissions: 'profile/permissions',
      Subscription: 'profile/plan',
      Emergency: 'emergency',
      Notifications: 'notifications',
      Help: 'help',
      Feedback: 'profile/feedback',
      AdminDashboard: 'admin',
      Privacy: 'profile/privacy',
      Welcome: 'welcome',
      Country: 'country',
      FuelPass: 'fuel-pass',
      InsuranceCard: 'insurance-card/:vehicleId',
      Auth: 'sign-in',
      ForgotPassword: 'forgot-password',
    },
  },
};

/** The URL the page was opened at, so a reloaded deep link survives the splash/auth gating. */
function initialWebPath(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const path = window.location.pathname + window.location.search;
  return path === '/' || path.startsWith('/home') ? null : path;
}

const PUBLIC_ROUTES = new Set(['Welcome', 'Auth', 'ForgotPassword', 'VerifyCode', 'ResetPassword', 'Splash', 'Country']);

export default function AppNavigator() {
  const { screen, isAuthenticated, isGuest, mustSetPassword } = useAppSelector((s) => s.auth);
  const onboarded = useAppSelector((s) => s.settings.onboarded);
  const { c, dark } = useTheme();
  const loggedIn = isAuthenticated || isGuest;
  const [route, setRoute] = useState<RouteName>(undefined);
  const pendingPath = useRef(initialWebPath());
  const appReady = onboarded && loggedIn && !mustSetPassword;
  // Arriving from the website's sign-up / sign-in buttons (?start=) or at an in-app link
  // while signed out: open the sign-in screen on the right tab once it shows.
  useState(() => {
    const start = takeStartRedirect();
    if (start) setAuthIntent(start);
    return null;
  });

  // The signed-in screens only exist once the session is restored, so the URL opened on
  // a reload cannot be resolved up front. Replay it, with Home underneath, once they mount.
  useEffect(() => {
    if (!appReady || !pendingPath.current) return;
    const path = pendingPath.current;
    pendingPath.current = null;
    const target = getStateFromPath(path, linking.config)?.routes.slice(-1)[0];
    if (!target || target.name === 'Home' || PUBLIC_ROUTES.has(target.name)) return;
    // The navigator can still be settling the screens that just mounted, and drops a reset
    // made mid-settle, so retry briefly until the target is actually showing.
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout>;
    const tryReset = () => {
      if (navigationRef.isReady()) {
        if (navigationRef.getCurrentRoute()?.name === target.name) return;
        navigationRef.reset({ index: 1, routes: [{ name: 'Home' }, { name: target.name, params: target.params }] as never });
      }
      if (++attempts < 15) timer = setTimeout(tryReset, 100);
    };
    timer = setTimeout(tryReset, 0);
    return () => clearTimeout(timer);
  }, [appReady]);

  const navTheme = {
    ...(dark ? DarkTheme : DefaultTheme),
    colors: { ...(dark ? DarkTheme : DefaultTheme).colors, background: c.bg, card: c.surface, text: c.text, border: c.border, primary: c.accent },
  };

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navTheme}
      linking={linking}
      documentTitle={{ formatter: () => 'RiyaLog' }}
      onReady={() => setRoute(navigationRef.getCurrentRoute()?.name as RouteName)}
      onStateChange={() => setRoute(navigationRef.getCurrentRoute()?.name as RouteName)}
    >
      <CurrentRouteProvider value={route}>
        <AppShell>
          <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
            {screen === 'splash' && <Stack.Screen name="Splash" component={SplashScreen} />}
            {/* The country answer shapes emergency numbers, units and which features exist,
                so it is asked before anything else — signed in or not. */}
            {screen !== 'splash' && !onboarded && (
              <>
                <Stack.Screen name="Welcome" component={WelcomeScreen} />
                <Stack.Screen name="Country" component={CountryScreen} />
              </>
            )}
            {screen !== 'splash' && onboarded && !loggedIn && (
              <>
                <Stack.Screen name="Auth" component={AuthScreen} />
                <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
                <Stack.Screen name="VerifyCode" component={VerifyCodeScreen} />
                <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
              </>
            )}
            {/* A Google account with no password yet sees only this — a hard gate. */}
            {onboarded && loggedIn && mustSetPassword && <Stack.Screen name="SetPassword" component={SetPasswordScreen} />}
            {appReady && (
              <>
                <Stack.Screen name="Home" component={HomeScreen} />
                <Stack.Screen name="Vehicles" component={VehiclesScreen} />
                <Stack.Screen name="Reminders" component={RemindersScreen} />
                <Stack.Screen name="Expenses" component={ExpensesScreen} />
                <Stack.Screen name="Profile" component={ProfileScreen} />
                <Stack.Screen name="VehicleDetail" component={VehicleDetailScreen} />
                <Stack.Screen name="VehicleForm" component={VehicleFormScreen} />
                <Stack.Screen name="Scan" component={ScanScreen} />
                <Stack.Screen name="ServiceForm" component={ServiceFormScreen} />
                <Stack.Screen name="ReminderForm" component={ReminderFormScreen} />
                <Stack.Screen name="ExpenseForm" component={ExpenseFormScreen} />
                <Stack.Screen name="Documents" component={DocumentsScreen} />
                <Stack.Screen name="AddDocument" component={AddDocumentScreen} />
                <Stack.Screen name="InsuranceCard" component={InsuranceCardScreen} />
                <Stack.Screen name="FuelPass" component={FuelPassScreen} />
                <Stack.Screen name="EditProfile" component={EditProfileScreen} />
                <Stack.Screen name="Permissions" component={PermissionsScreen} />
                <Stack.Screen name="Subscription" component={SubscriptionScreen} />
                <Stack.Screen name="Emergency" component={EmergencyScreen} />
                <Stack.Screen name="Notifications" component={NotificationsScreen} />
                <Stack.Screen name="Help" component={HelpScreen} />
                <Stack.Screen name="Feedback" component={FeedbackScreen} />
                <Stack.Screen name="Privacy" component={PrivacyScreen} />
                <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} />
              </>
            )}
          </Stack.Navigator>
        </AppShell>
      </CurrentRouteProvider>
    </NavigationContainer>
  );
}
