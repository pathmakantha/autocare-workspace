import { useVehicles } from '@/hooks/useVehicles';
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { BellOff, Settings2 } from 'lucide-react-native';
import { useAppSelector } from '@/redux/hooks';
import { useUi } from '@/hooks/useUi';
import { space } from '@/design/tokens';
import { buildReminderItems, ReminderItem } from '@/domain/renewals';
import { RootStackParamList } from '@/navigation/types';
import { Screen } from '@/components/shell/Screen';
import { EmptyState, ListSkeleton } from '@/components/ui/Feedback';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { ReminderRow } from '@/components/vehicle/rows';

type Nav = NativeStackNavigationProp<RootStackParamList>;

/** In-app alerts behind the bell: everything overdue or due within 30 days. */
export default function NotificationsScreen() {
  const navigation = useNavigation<Nav>();
  const t = useUi();
  const vehicles = useVehicles();
  const vehicleStatus = useAppSelector((s) => s.vehicles.status);
  const records = useAppSelector((s) => s.maintenance.records);
  const reminders = useAppSelector((s) => s.reminders.reminders);

  const { overdue, soon } = useMemo(() => {
    const open = buildReminderItems(vehicles, records, reminders, t).filter((i) => !i.completed);
    const isOverdue = (i: ReminderItem) => (i.daysLeft != null && i.daysLeft < 0) || (i.kmLeft != null && i.kmLeft < 0);
    return {
      overdue: open.filter(isOverdue),
      soon: open.filter((i) => !isOverdue(i) && i.urgency <= 30),
    };
  }, [vehicles, records, reminders, t]);

  const open = (i: ReminderItem) => {
    if (i.source === 'custom') navigation.navigate('Reminders');
    else if (i.source === 'service') navigation.navigate('ServiceForm', { vehicleId: i.vehicleId });
    else navigation.navigate('VehicleForm', { vehicleId: i.vehicleId });
  };

  const section = (title: string, items: ReminderItem[]) =>
    items.length > 0 && (
      <View style={{ marginBottom: space[6] }}>
        <SectionHeader title={`${title} · ${items.length}`} />
        <ListGroup>
          {items.map((i) => (
            <ReminderRow key={i.key} item={i} t={t} onPress={() => open(i)} />
          ))}
        </ListGroup>
      </View>
    );

  const loading = vehicleStatus === 'loading' && vehicles.length === 0;
  return (
    <Screen back narrow title={t.notificationsTitle} subtitle={t.notificationsPageSub} crumbs={[t.workspace, t.notificationsTitle]}>
      {loading ? (
        <ListSkeleton />
      ) : overdue.length + soon.length === 0 ? (
        <EmptyState icon={BellOff} title={t.noAlertsTitle} body={t.noAlertsBody} />
      ) : (
        <>
          {section(t.overdueSection, overdue)}
          {section(t.dueSoonSection, soon)}
        </>
      )}
      <ListGroup>
        <ListRow icon={Settings2} title={t.notificationSettings} chevron onPress={() => navigation.navigate('Profile')} />
      </ListGroup>
    </Screen>
  );
}
