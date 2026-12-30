import type { Vehicle } from '@/types/vehicle';

export type RootStackParamList = {
  Splash: undefined;
  Welcome: undefined;
  /** keepLanguage: the person already picked a language on the welcome screen. */
  Country: { keepLanguage?: boolean } | undefined;
  Auth: undefined;
  ForgotPassword: undefined;
  VerifyCode: { email: string };
  ResetPassword: { email: string; resetToken: string };
  SetPassword: undefined;

  // Main destinations (bottom bar on phones, sidebar on tablet/desktop)
  Home: { tutorial?: boolean } | undefined;
  Vehicles: undefined;
  Reminders: undefined;
  Expenses: undefined;
  Profile: undefined;

  VehicleDetail: { vehicleId: string };
  /** type/brand/model/mileage prefill a new vehicle, e.g. from the marketing site's demo. */
  VehicleForm: { vehicleId?: string; sharedVehicle?: Vehicle; type?: string; brand?: string; model?: string; mileage?: string } | undefined;
  Scan: { vehicleId?: string } | undefined;
  ServiceForm: { vehicleId?: string; recordId?: string } | undefined;
  ReminderForm: { vehicleId?: string } | undefined;
  ExpenseForm: { vehicleId?: string } | undefined;
  Documents: { vehicleId?: string } | undefined;
  AddDocument: { vehicleId: string };

  // Screens kept from before the redesign
  InsuranceCard: { vehicleId: string };
  FuelPass: undefined;
  EditProfile: undefined;
  Permissions: undefined;
  /** `payment` is set when coming back from hosted checkout: returned | cancelled. */
  /** `trial` opens the free trial's first step. */
  Subscription: { payment?: string; trial?: string } | undefined;
  Emergency: undefined;
  Notifications: undefined;
  Help: undefined;
  Feedback: undefined;
  Privacy: undefined;
  /** Owner-only dashboard; the API refuses everyone not in ADMIN_EMAILS. */
  AdminDashboard: undefined;
};

export type TabRoute = 'Home' | 'Vehicles' | 'Reminders' | 'Expenses' | 'Profile';
export const TAB_ROUTES: TabRoute[] = ['Home', 'Vehicles', 'Reminders', 'Expenses', 'Profile'];

/** Which main destination a nested screen belongs to, for the active nav item. */
export const TAB_FOR_ROUTE: Partial<Record<keyof RootStackParamList, TabRoute>> = {
  Home: 'Home',
  Vehicles: 'Vehicles',
  VehicleDetail: 'Vehicles',
  VehicleForm: 'Vehicles',
  Scan: 'Vehicles',
  ServiceForm: 'Vehicles',
  Reminders: 'Reminders',
  ReminderForm: 'Reminders',
  Expenses: 'Expenses',
  ExpenseForm: 'Expenses',
  Profile: 'Profile',
  Documents: 'Profile',
  AddDocument: 'Profile',
  InsuranceCard: 'Profile',
  FuelPass: 'Profile',
  EditProfile: 'Profile',
  Permissions: 'Profile',
  Subscription: 'Profile',
  Emergency: 'Profile',
  Help: 'Profile',
  Feedback: 'Profile',
  Privacy: 'Profile',
  AdminDashboard: 'Profile',
};

/** Forms open without the floating action button. */
export const FORM_ROUTES: (keyof RootStackParamList)[] = [
  'VehicleForm',
  'Scan',
  'ServiceForm',
  'ReminderForm',
  'ExpenseForm',
  'AddDocument',
  'EditProfile',
  'Feedback',
];
