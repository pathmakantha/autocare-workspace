import { useVehicles } from '@/hooks/useVehicles';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { BellRing, CircleCheck, Plus, RotateCcw, Trash2 } from 'lucide-react-native';
import { useAppSelector } from '@/redux/hooks';
import { useUi } from '@/hooks/useUi';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { space } from '@/design/tokens';
import { RootStackParamList } from '@/navigation/types';
import { useRefreshAccount } from '@/data/AccountDataContext';
import { errorMessage, useDataActions } from '@/data/useDataActions';
import { buildReminderItems, ReminderItem } from '@/domain/renewals';
import { formatDate, formatKm } from '@/utils/format';
import { Screen } from '@/components/shell/Screen';
import { ReminderRow } from '@/components/vehicle/rows';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { ListGroup } from '@/components/ui/ListRow';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Sheet } from '@/components/ui/Sheet';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/Feedback';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Tab = 'upcoming' | 'completed';

export default function RemindersScreen() {
  const navigation = useNavigation<Nav>();
  const t = useUi();
  const toast = useToast();
  const confirm = useConfirm();
  const actions = useDataActions();
  const refresh = useRefreshAccount();
  const { isMobile } = useBreakpoint();
  const vehicles = useVehicles();
  const vehicleStatus = useAppSelector((s) => s.vehicles.status);
  const records = useAppSelector((s) => s.maintenance.records);
  const reminders = useAppSelector((s) => s.reminders.reminders);
  const remindersStatus = useAppSelector((s) => s.reminders.status);
  const [tab, setTab] = useState<Tab>('upcoming');
  const [selected, setSelected] = useState<ReminderItem | null>(null);
  const [busy, setBusy] = useState(false);

  const items = useMemo(() => buildReminderItems(vehicles, records, reminders, t), [vehicles, records, reminders, t]);
  const upcoming = items.filter((i) => !i.completed);
  const soon = upcoming.filter((i) => i.urgency <= 30);
  const later = upcoming.filter((i) => i.urgency > 30);
  const completed = items.filter((i) => i.completed);

  const open = (i: ReminderItem) => {
    if (i.source === 'custom' || i.source === 'service') setSelected(i);
    else navigation.navigate('VehicleForm', { vehicleId: i.vehicleId });
  };

  const toggleDone = async () => {
    const r = selected?.reminder;
    if (!r) return;
    setBusy(true);
    try {
      const done = !r.completedAt;
      await actions.setReminderCompleted(r, done);
      toast(done ? t.reminderCompleted : t.reminderReopened);
      setSelected(null);
    } catch (e) {
      toast(errorMessage(e, t.errorBody), 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const r = selected?.reminder;
    if (!r) return;
    setSelected(null);
    const ok = await confirm({ title: t.deleteReminderTitle, body: t.deleteReminderBody, confirmLabel: t.deleteConfirm, destructive: true });
    if (!ok) return;
    try {
      await actions.deleteReminder(r);
      toast(t.reminderDeleted);
    } catch (e) {
      toast(errorMessage(e, t.errorBody), 'error');
    }
  };

  const create = () => navigation.navigate('ReminderForm');
  const list = (rows: ReminderItem[]) => (
    <ListGroup>
      {rows.map((i) => (
        <ReminderRow key={i.key} item={i} t={t} onPress={() => open(i)} />
      ))}
    </ListGroup>
  );

  let body: React.ReactNode;
  if (vehicleStatus === 'loading' && vehicles.length === 0) body = <ListSkeleton rows={4} />;
  else if (vehicleStatus === 'failed' && vehicles.length === 0) body = <ErrorState onRetry={refresh} />;
  else if (tab === 'upcoming') {
    body =
      upcoming.length === 0 ? (
        <EmptyState icon={BellRing} title={t.noRemindersTitle} body={t.noRemindersBody} actionLabel={vehicles.length ? t.createReminder : undefined} onAction={vehicles.length ? create : undefined} />
      ) : (
        <View style={{ gap: space[5] }}>
          {soon.length > 0 && (
            <View>
              <SectionHeader title={t.upcoming} flush />
              {list(soon)}
            </View>
          )}
          {later.length > 0 && (
            <View>
              <SectionHeader title={t.later} flush />
              {list(later)}
            </View>
          )}
        </View>
      );
  } else {
    body = completed.length === 0 ? <EmptyState icon={CircleCheck} title={t.noCompletedTitle} body={t.noCompletedBody} /> : list(completed);
  }

  const r = selected?.reminder;
  const mileageService = selected?.source === 'service' ? selected : null;
  const goToServiceVehicle = (destination: 'VehicleForm' | 'ServiceForm') => {
    if (!mileageService) return;
    const { vehicleId } = mileageService;
    setSelected(null);
    if (destination === 'VehicleForm') navigation.navigate('VehicleForm', { vehicleId });
    else navigation.navigate('ServiceForm', { vehicleId });
  };
  const showEditDatesHint = upcoming.some((i) => i.source === 'vehicle');
  const showServiceMileageHint = upcoming.some((i) => i.source === 'service');
  return (
    <Screen
      title={t.remindersTitle}
      subtitle={t.remindersSub}
      crumbs={[t.personalGarage, t.remindersTitle]}
      onRefresh={refresh}
      actions={!isMobile && vehicles.length > 0 ? <Button label={t.createReminder} icon={Plus} size="md" onPress={create} /> : undefined}
    >
      <SegmentedControl
        segments={[
          { value: 'upcoming', label: t.upcoming },
          { value: 'completed', label: t.completed },
        ]}
        value={tab}
        onChange={setTab}
        accessibilityLabel={t.remindersTitle}
      />
      {remindersStatus === 'unavailable' && (
        <AppText variant="small" color="textMuted" style={{ marginTop: space[3] }}>
          {t.featureUnavailableBody}
        </AppText>
      )}
      <View style={{ marginTop: space[5] }}>{body}</View>
      {isMobile && vehicles.length > 0 && (
        <Button label={t.createReminder} icon={Plus} variant="secondary" onPress={create} style={{ marginTop: space[5] }} />
      )}
      {tab === 'upcoming' && showEditDatesHint && (
        <AppText variant="caption" color="textMuted" style={{ marginTop: space[4] }}>
          {t.editDatesHint}
        </AppText>
      )}
      {tab === 'upcoming' && showServiceMileageHint && (
        <AppText variant="caption" color="textMuted" style={{ marginTop: space[4] }}>
          {t.serviceMileageHint}
        </AppText>
      )}

      <Sheet
        visible={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.title ?? ''}
        subtitle={selected ? [selected.vehicleName, selected.dateIso ? formatDate(selected.dateIso, t, { year: true }) : null, selected.dueKm != null ? formatKm(selected.dueKm, t) : null].filter(Boolean).join(' · ') : undefined}
        footer={mileageService ? (
          <View style={{ gap: space[3] }}>
            <Button label={t.editVehicle} variant="secondary" onPress={() => goToServiceVehicle('VehicleForm')} fullWidth />
            <Button label={t.addServiceRecord} icon={Plus} onPress={() => goToServiceVehicle('ServiceForm')} fullWidth />
          </View>
        ) : (
          <View style={{ gap: space[3] }}>
            <Button label={r?.completedAt ? t.reopen : t.markDone} icon={r?.completedAt ? RotateCcw : CircleCheck} onPress={toggleDone} loading={busy} fullWidth />
            <Button label={t.delete} icon={Trash2} variant="dangerGhost" onPress={remove} fullWidth />
          </View>
        )}
      >
        {mileageService ? (
          <View style={{ gap: space[2] }}>
            {mileageService.kmLeft != null && (
              <AppText variant="bodyStrong">
                {mileageService.kmLeft > 0
                  ? formatKm(mileageService.kmLeft, t) + ' ' + t.kmRemaining
                  : t.serviceDueAuto}
              </AppText>
            )}
            <AppText variant="body" color="textMuted">{t.serviceMileageHint}</AppText>
          </View>
        ) : r?.notes ? (
          <AppText variant="body" color="textMuted">
            {r.notes}
          </AppText>
        ) : null}
      </Sheet>
    </Screen>
  );
}
