import { useVehicles } from '@/hooks/useVehicles';
import { useAddRecord } from '@/scan/ScanEntry';
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CarFront, FileText, Plus, Wallet, Bell } from 'lucide-react-native';
import { useAppSelector } from '@/redux/hooks';
import { useUi } from '@/hooks/useUi';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { space } from '@/design/tokens';
import { RootStackParamList } from '@/navigation/types';
import { goToTab } from '@/navigation/navigationRef';
import { useRefreshAccount } from '@/data/AccountDataContext';
import { buildReminderItems, heroStatus, serviceStatus } from '@/domain/renewals';
import { buildCostEntries } from '@/domain/costs';
import { firstName, greeting } from '@/utils/format';
import { vehicleDisplayName } from '@/utils/vehicle';
import { Screen, TwoColumn } from '@/components/shell/Screen';
import { VehicleHeroCard } from '@/components/vehicle/VehicleHeroCard';
import { VehicleSwitcher } from '@/components/vehicle/VehicleSwitcher';
import { NextServiceCard } from '@/components/vehicle/NextServiceCard';
import { ReviewPromptCard } from '@/review/ReviewPromptCard';
import { GettingStarted } from '@/components/vehicle/GettingStarted';
import { FuelPassQuickCard } from '@/components/fuel/FuelPassQuickCard';
import { CostRow, ReminderRow } from '@/components/vehicle/rows';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { ListGroup } from '@/components/ui/ListRow';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, ListSkeleton, Skeleton } from '@/components/ui/Feedback';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function HomeScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<RootStackParamList, 'Home'>>();
  const t = useUi();
  const refresh = useRefreshAccount();
  const { isDesktop } = useBreakpoint();
  const user = useAppSelector((s) => s.auth.user);
  const vehicles = useVehicles();
  const vehicleStatus = useAppSelector((s) => s.vehicles.status);
  const records = useAppSelector((s) => s.maintenance.records);
  const recordsStatus = useAppSelector((s) => s.maintenance.allStatus);
  const reminders = useAppSelector((s) => s.reminders.reminders);
  const expenses = useAppSelector((s) => s.expenses.expenses);
  const fuelLogs = useAppSelector((s) => s.fuel.logs);
  const currency = useAppSelector((s) => s.settings.currency);

  // The vehicle the page is about. Defaults to the primary vehicle (first in the
  // ordered list); every card on the page follows it.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const primary = vehicles.find((v) => v.id === selectedId) ?? vehicles[0];
  const { open, setHomeVehicle } = useAddRecord();
  useEffect(() => { setHomeVehicle(primary?.id); }, [primary?.id, setHomeVehicle]);
  const isPrimary = !!primary && primary.id === vehicles[0]?.id;
  const multi = vehicles.length > 1;
  const upcoming = useMemo(
    () =>
      buildReminderItems(vehicles, records, reminders, t)
        .filter((i) => !i.completed && i.source !== 'service' && (!primary || i.vehicleId === primary.id))
        .slice(0, 3),
    [vehicles, records, reminders, t, primary]
  );
  const recent = useMemo(
    () => buildCostEntries(records, expenses, fuelLogs, t).filter((e) => !primary || e.vehicleId === primary.id).slice(0, 3),
    [records, expenses, fuelLogs, t, primary]
  );
  const vehicleName = (id: string) => {
    const v = vehicles.find((x) => x.id === id);
    return v ? vehicleDisplayName(v) : undefined;
  };

  const name = firstName(user?.name);
  const title = name ? `${greeting(t)}, ${name}` : greeting(t);
  const loading = vehicleStatus === 'loading' && vehicles.length === 0;

  if (vehicleStatus === 'failed' && vehicles.length === 0) {
    return (
      <Screen title={title} subtitle={t.dashboardSub} crumbs={[t.personalGarage, t.overviewCrumb]}>
        <ErrorState onRetry={refresh} />
      </Screen>
    );
  }

  const quickActions = (
    <>
      <SectionHeader title={t.quickActions} />
      <View style={{ flexDirection: 'row', gap: space[3] }}>
        <View style={{ flex: 1 }}>
          <Button label={t.addRecord} icon={Plus} onPress={open} disabled={!primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label={t.navDocuments} icon={FileText} variant="secondary" onPress={() => navigation.navigate('Documents', primary ? { vehicleId: primary.id } : undefined)} />
        </View>
      </View>
    </>
  );

  const main = loading ? (
    <View style={{ gap: space[4] }}>
      <Skeleton height={340} rounded={24} />
      <Skeleton height={180} rounded={16} />
    </View>
  ) : primary ? (
    <>
      <VehicleHeroCard
        vehicle={primary}
        eyebrow={isPrimary ? t.primaryVehicle : undefined}
        status={heroStatus(primary, records, t)}
        actionLabel={t.viewVehicle}
        onPress={() => navigation.navigate('VehicleDetail', { vehicleId: primary.id })}
      />
      {primary.fuelType !== 'ELECTRIC' && <FuelPassQuickCard key={primary.id} vehicles={[primary]} onOpenFuel={() => navigation.navigate('FuelPass')} />}
      {recordsStatus === 'loading' ? (
        <Skeleton height={180} rounded={16} style={{ marginTop: space[4] }} />
      ) : (
        <View style={{ marginTop: space[4] }}>
          <NextServiceCard
            status={serviceStatus(primary, records, t)}
            onAddService={() => navigation.navigate('ServiceForm', { vehicleId: primary.id })}
          />
        </View>
      )}
      {quickActions}
    </>
  ) : (
    <EmptyState
      icon={CarFront}
      title={t.noVehiclesTitle}
      body={t.noVehiclesBody}
      actionLabel={t.addVehicle}
      onAction={() => navigation.navigate('VehicleForm')}
    />
  );

  const aside = (
    <View style={{ marginTop: isDesktop ? -space[6] : 0 }}>
      <SectionHeader title={t.upcomingRenewals} actionLabel={t.viewAll} onAction={() => goToTab('Reminders')} />
      {loading ? (
        <ListSkeleton rows={3} />
      ) : upcoming.length ? (
        <ListGroup>
          {upcoming.map((item) => (
            <ReminderRow key={item.key} item={item} t={t} showVehicle={false} onPress={() => navigation.navigate('VehicleDetail', { vehicleId: item.vehicleId })} />
          ))}
        </ListGroup>
      ) : (
        <EmptyState icon={Bell} title={t.noRemindersTitle} body={t.noRemindersBody} compact />
      )}

      <SectionHeader title={t.recentExpenses} actionLabel={t.viewReport} onAction={() => goToTab('Expenses')} />
      {loading || recordsStatus === 'loading' ? (
        <ListSkeleton rows={2} />
      ) : recent.length ? (
        <ListGroup>
          {recent.map((e) => (
            <CostRow key={e.key} entry={e} t={t} vehicleName={multi ? undefined : vehicleName(e.vehicleId)} currency={currency} />
          ))}
        </ListGroup>
      ) : (
        <EmptyState
          icon={Wallet}
          title={t.noExpensesTitle}
          body={t.noExpensesBody}
          compact
          actionLabel={primary ? t.addExpense : undefined}
          onAction={primary ? () => navigation.navigate('ExpenseForm', { vehicleId: primary.id }) : undefined}
        />
      )}
    </View>
  );

  return (
    <Screen title={title} subtitle={t.dashboardSub} crumbs={[t.personalGarage, t.overviewCrumb]} onRefresh={refresh}>
      {!loading && primary && (
        <VehicleSwitcher vehicles={vehicles} selectedId={primary.id} onSelect={setSelectedId} label={t.myVehicles} />
      )}
      {!loading && primary && <ReviewPromptCard />}
      <TwoColumn main={<>
        {!loading && <GettingStarted replay={route.params?.tutorial === true} onReplayOpened={() => navigation.setParams({ tutorial: false })} />}
        {main}
      </>} aside={aside} asideWidth={420} />
    </Screen>
  );
}
