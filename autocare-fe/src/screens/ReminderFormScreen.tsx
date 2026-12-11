import { useVehicles } from '@/hooks/useVehicles';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CarFront, Save } from 'lucide-react-native';
import { useAppSelector } from '@/redux/hooks';
import { useUi } from '@/hooks/useUi';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { space } from '@/design/tokens';
import { fmt } from '@/i18n/ui';
import { RootStackParamList } from '@/navigation/types';
import { errorMessage, useDataActions } from '@/data/useDataActions';
import { formatKm, todayIso } from '@/utils/format';
import { vehicleDisplayName } from '@/utils/vehicle';
import type { ReminderTrigger } from '@/types/reminder';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormCard } from '@/components/ui/FormCard';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { DateField } from '@/components/ui/DateField';
import { FieldShell, TextField } from '@/components/ui/TextField';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SelectField } from '@/components/ui/SelectField';
import { EmptyState } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Errors = Partial<Record<'vehicle' | 'title' | 'date' | 'mileage', string>>;

const DAY_OPTIONS = ['0', '1', '7', '14', '30'] as const;
const KM_OPTIONS = ['0', '250', '500', '1000'] as const;
const digits = (s: string) => s.replace(/[^\d]/g, '');

export default function ReminderFormScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<RootStackParamList, 'ReminderForm'>>();
  const t = useUi();
  const toast = useToast();
  const actions = useDataActions();
  const { isMobile } = useBreakpoint();
  const vehicles = useVehicles();

  const [vehicleId, setVehicleId] = useState<string | null>(route.params?.vehicleId ?? vehicles[0]?.id ?? null);
  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const [title, setTitle] = useState('');
  const [trigger, setTrigger] = useState<ReminderTrigger>('DATE');
  const [dueDate, setDueDate] = useState('');
  const [dueMileage, setDueMileage] = useState('');
  const [days, setDays] = useState<(typeof DAY_OPTIONS)[number]>('7');
  const [km, setKm] = useState<(typeof KM_OPTIONS)[number]>('500');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const vehicleOptions = useMemo(
    () => vehicles.map((v) => ({ value: v.id, label: vehicleDisplayName(v), description: v.registrationNumber })),
    [vehicles]
  );
  const dayLabel = (d: string) => (d === '0' ? t.onTheDay : d === '1' ? t.dayBefore : fmt(t.daysBefore, { n: d }));
  const kmLabel = (k: string) => (k === '0' ? t.onTheDay : fmt(t.kmBefore, { n: k }));
  const usesDate = trigger !== 'MILEAGE';
  const usesKm = trigger !== 'DATE';

  const save = async () => {
    setFormError(null);
    const next: Errors = {};
    if (!vehicle) next.vehicle = t.selectVehicle;
    if (!title.trim()) next.title = t.required;
    if (usesDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) next.date = t.dateInvalid;
    const mileage = parseInt(dueMileage, 10);
    if (usesKm && (!Number.isFinite(mileage) || (vehicle && mileage <= vehicle.mileage) || mileage > 10_000_000)) {
      next.mileage = fmt(t.dueMileageInvalid, { km: vehicle ? formatKm(vehicle.mileage, t) : '0' });
    }
    setErrors(next);
    if (Object.keys(next).length > 0 || !vehicle) {
      setFormError(t.fixErrors);
      return;
    }
    setSaving(true);
    try {
      await actions.saveReminder(vehicle.id, {
        title: title.trim(),
        triggerType: trigger,
        dueDate: usesDate ? dueDate : null,
        dueMileage: usesKm ? mileage : null,
        notifyDaysBefore: usesDate ? Number(days) : null,
        notifyKmBefore: usesKm ? Number(km) : null,
        notes: notes.trim() || null,
      });
      toast(t.reminderCreated);
      navigation.goBack();
    } catch (e) {
      setFormError(errorMessage(e, t.errorBody));
    } finally {
      setSaving(false);
    }
  };

  if (vehicles.length === 0) {
    return (
      <Screen back narrow title={t.createReminder}>
        <EmptyState icon={CarFront} title={t.noVehiclesTitle} body={t.noVehiclesBody} actionLabel={t.addVehicle} onAction={() => navigation.replace('VehicleForm')} />
      </Screen>
    );
  }

  const saveButton = <Button label={t.createReminder} icon={Save} onPress={save} loading={saving} fullWidth />;

  return (
    <Screen back narrow title={t.createReminder} subtitle={t.createReminderSub} crumbs={[t.remindersTitle, t.createReminder]} footer={isMobile ? saveButton : undefined}>
      <FormCard>
        <SelectField label={t.vehicle} value={vehicleId} options={vehicleOptions} onChange={setVehicleId} placeholder={t.selectVehicle} error={errors.vehicle} />
        <TextField label={t.reminderTitle} value={title} onChangeText={setTitle} placeholder={t.reminderTitlePlaceholder} error={errors.title} maxLength={80} />
        <FieldShell label={t.remindMeBy} hint={trigger === 'BOTH' ? t.triggerBothHint : undefined}>
          <SegmentedControl
            segments={[
              { value: 'DATE', label: t.triggerDate },
              { value: 'MILEAGE', label: t.triggerMileage },
              { value: 'BOTH', label: t.triggerBoth },
            ]}
            value={trigger}
            onChange={setTrigger}
            accessibilityLabel={t.remindMeBy}
          />
        </FieldShell>
        {usesDate && <DateField label={t.dueDate} value={dueDate} onChange={setDueDate} min={todayIso()} error={errors.date} />}
        {usesKm && (
          <TextField
            label={t.dueMileage}
            value={dueMileage}
            onChangeText={(v) => setDueMileage(digits(v).slice(0, 8))}
            keyboardType="number-pad"
            inputMode="numeric"
            suffix={t.km}
            hint={vehicle ? `${t.currentMileage}: ${formatKm(vehicle.mileage, t)}` : undefined}
            error={errors.mileage}
          />
        )}
        <FieldShell label={t.notifyInAdvance}>
          <View style={{ gap: space[3] }}>
            {usesDate && (
              <ChipGroup options={DAY_OPTIONS.map((d) => ({ value: d, label: dayLabel(d) }))} selected={[days]} onChange={(v) => v[0] && setDays(v[0])} accessibilityLabel={t.notifyInAdvance} />
            )}
            {usesKm && (
              <ChipGroup options={KM_OPTIONS.map((k) => ({ value: k, label: kmLabel(k) }))} selected={[km]} onChange={(v) => v[0] && setKm(v[0])} accessibilityLabel={t.notifyInAdvance} />
            )}
          </View>
        </FieldShell>
        <TextField label={t.notes} optionalLabel={t.optional} value={notes} onChangeText={setNotes} multiline numberOfLines={3} maxLength={1000} style={{ minHeight: 96, textAlignVertical: 'top' }} />
      </FormCard>
      {formError && (
        <AppText variant="small" color="dangerText" style={{ marginTop: space[4] }} accessibilityLiveRegion="polite">
          {formError}
        </AppText>
      )}
      {!isMobile && <View style={{ marginTop: space[6], alignSelf: 'flex-end', minWidth: 220 }}>{saveButton}</View>}
    </Screen>
  );
}
