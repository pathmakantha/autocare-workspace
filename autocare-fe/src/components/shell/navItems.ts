import { Bell, CarFront, FileText, House, User, Wallet } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import type { UiStrings } from '@/i18n/ui';
import type { RootStackParamList } from '@/navigation/types';

export interface NavItem {
  route: keyof RootStackParamList;
  label: (t: UiStrings) => string;
  /** Bottom-bar label, where the full one is too long for a fifth of a phone screen. */
  shortLabel?: (t: UiStrings) => string;
  icon: LucideIcon;
  /** Shown in the sidebar only (phones reach it from Home and Profile). */
  sidebarOnly?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { route: 'Home', label: (t) => t.navHome, icon: House },
  { route: 'Vehicles', label: (t) => t.navVehicles, shortLabel: (t) => t.navVehiclesShort, icon: CarFront },
  { route: 'Reminders', label: (t) => t.navReminders, shortLabel: (t) => t.navRemindersShort, icon: Bell },
  { route: 'Documents', label: (t) => t.navDocuments, icon: FileText, sidebarOnly: true },
  { route: 'Expenses', label: (t) => t.navExpenses, shortLabel: (t) => t.navExpensesShort, icon: Wallet },
  { route: 'Profile', label: (t) => t.navProfile, shortLabel: (t) => t.navProfileShort, icon: User },
];
