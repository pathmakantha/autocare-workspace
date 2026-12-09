import React, { useState } from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme, LinkingOptions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAppSelector } from '@/redux/hooks';
import { useTheme } from '@/hooks/useTheme';
import { RootStackParamList } from './types';
import { navigationRef } from './navigationRef';
import { CurrentRouteProvider, RouteName } from '@/components/shell/RouteContext';
import { AppShell } from '@/components/shell/AppShell';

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

const Stack = createNativeStackNavigator<RootStackParamList>();

/** Readable web URLs; on native these also power deep links (autocare://vehicles/…). */
const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['autocare://'],
  config: {
    screens: {
      Home: '',
      Vehicles: 'vehicles',
      VehicleForm: 'vehicles/edit/:vehicleId?',
      VehicleDetail: 'vehicles/:vehicleId',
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
      FuelPass: 'fuel-pass',
      InsuranceCard: 'insurance-card/:vehicleId',
      Auth: 'sign-in',
      ForgotPassword: 'forgot-password',
    },
  },
};

export default function AppNavigator() {
  const { screen, isAuthenticated, isGuest, mustSetPassword } = useAppSelector((s) => s.auth);
  const onboarded = useAppSelector((s) => s.settings.onboarded);
  const { c, dark } = useTheme();
  const loggedIn = isAuthenticated || isGuest;
  const [route, setRoute] = useState<RouteName>(undefined);

  const navTheme = {
    ...(dark ? DarkTheme : DefaultTheme),
    colors: { ...(dark ? DarkTheme : DefaultTheme).colors, background: c.bg, card: c.surface, text: c.text, border: c.border, primary: c.accent },
  };

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navTheme}
      linking={linking}
      documentTitle={{ formatter: () => 'AutoCare' }}
      onReady={() => setRoute(navigationRef.getCurrentRoute()?.name as RouteName)}
      onStateChange={() => setRoute(navigationRef.getCurrentRoute()?.name as RouteName)}
    >
      <CurrentRouteProvider value={route}>
        <AppShell>
          <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
            {screen === 'splash' && <Stack.Screen name="Splash" component={SplashScreen} />}
            {/* The country answer shapes emergency numbers, units and which features exist,
                so it is asked before anything else — signed in or not. */}
            {screen !== 'splash' && !onboarded && <Stack.Screen name="Country" component={CountryScreen} />}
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
            {onboarded && loggedIn && !mustSetPassword && (
              <>
                <Stack.Screen name="Home" component={HomeScreen} />
                <Stack.Screen name="Vehicles" component={VehiclesScreen} />
                <Stack.Screen name="Reminders" component={RemindersScreen} />
                <Stack.Screen name="Expenses" component={ExpensesScreen} />
                <Stack.Screen name="Profile" component={ProfileScreen} />
                <Stack.Screen name="VehicleDetail" component={VehicleDetailScreen} />
                <Stack.Screen name="VehicleForm" component={VehicleFormScreen} />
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
              </>
            )}
          </Stack.Navigator>
        </AppShell>
      </CurrentRouteProvider>
    </NavigationContainer>
  );
}
