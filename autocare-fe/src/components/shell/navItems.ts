import { Bell, CarFront, FileText, House, User, Wallet } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import type { UiStrings } from '@/i18n/ui';
import type { RootStackParamList } from '@/navigation/types';

export interface NavItem {
  route: keyof RootStackParamList;
  label: (t: UiStrings) => string;
  icon: LucideIcon;
  /** Shown in the sidebar only (phones reach it from Home and Profile). */
  sidebarOnly?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { route: 'Home', label: (t) => t.navHome, icon: House },
  { route: 'Vehicles', label: (t) => t.navVehicles, icon: CarFront },
  { route: 'Reminders', label: (t) => t.navReminders, icon: Bell },
  { route: 'Documents', label: (t) => t.navDocuments, icon: FileText, sidebarOnly: true },
  { route: 'Expenses', label: (t) => t.navExpenses, icon: Wallet },
  { route: 'Profile', label: (t) => t.navProfile, icon: User },
];
