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
import { costCategoryLabel } from '@/domain/costs';
import { todayIso } from '@/utils/format';
import { vehicleDisplayName } from '@/utils/vehicle';
import { EXPENSE_CATEGORIES, ExpenseCategory } from '@/types/expense';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormCard } from '@/components/ui/FormCard';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { DateField } from '@/components/ui/DateField';
import { FieldShell, TextField } from '@/components/ui/TextField';
import { SelectField } from '@/components/ui/SelectField';
import { EmptyState } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Errors = Partial<Record<'vehicle' | 'amount' | 'date', string>>;

export default function ExpenseFormScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<RootStackParamList, 'ExpenseForm'>>();
  const t = useUi();
  const toast = useToast();
  const actions = useDataActions();
  const { isMobile } = useBreakpoint();
  const vehicles = useVehicles();
  const currency = useAppSelector((s) => s.settings.currency);

  const [vehicleId, setVehicleId] = useState<string | null>(route.params?.vehicleId ?? vehicles[0]?.id ?? null);
  const [category, setCategory] = useState<ExpenseCategory>('FUEL');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayIso());
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const vehicleOptions = useMemo(
    () => vehicles.map((v) => ({ value: v.id, label: vehicleDisplayName(v), description: v.registrationNumber })),
    [vehicles]
  );
  const categoryOptions = useMemo(() => EXPENSE_CATEGORIES.map((c) => ({ value: c, label: costCategoryLabel(c, t) })), [t]);

  const save = async () => {
    setFormError(null);
    const next: Errors = {};
    if (!vehicleId) next.vehicle = t.selectVehicle;
    const value = Number(amount.replace(/,/g, ''));
    if (!Number.isFinite(value) || value <= 0 || value > 100_000_000) next.amount = t.costInvalid;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) next.date = t.dateInvalid;
    else if (date > todayIso()) next.date = t.dateFuture;
    setErrors(next);
    if (Object.keys(next).length > 0 || !vehicleId) {
      setFormError(t.fixErrors);
      return;
    }
    setSaving(true);
    try {
      await actions.saveExpense(vehicleId, { category, amount: value, date, title: title.trim() || null, notes: notes.trim() || null });
      toast(t.expenseSaved);
      navigation.goBack();
    } catch (e) {
      setFormError(errorMessage(e, t.errorBody));
    } finally {
      setSaving(false);
    }
  };

  if (vehicles.length === 0) {
    return (
      <Screen back narrow title={t.addExpense}>
        <EmptyState icon={CarFront} title={t.noVehiclesTitle} body={t.noVehiclesBody} actionLabel={t.addVehicle} onAction={() => navigation.replace('VehicleForm')} />
      </Screen>
    );
  }

  const saveButton = <Button label={t.saveExpense} icon={Save} onPress={save} loading={saving} fullWidth />;

  return (
    <Screen back narrow title={t.addExpense} subtitle={t.addExpenseSub} crumbs={[t.expensesTitle, t.addExpense]} footer={isMobile ? saveButton : undefined}>
      <FormCard>
        <SelectField label={t.vehicle} value={vehicleId} options={vehicleOptions} onChange={setVehicleId} placeholder={t.selectVehicle} error={errors.vehicle} />
        <FieldShell label={t.category}>
          <ChipGroup options={categoryOptions} selected={[category]} onChange={(v) => v[0] && setCategory(v[0])} accessibilityLabel={t.category} />
        </FieldShell>
        <View style={{ flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? 0 : space[4] }}>
          <View style={{ flex: 1 }}>
            <TextField
              label={fmt(t.amount, { currency })}
              value={amount}
              onChangeText={(v) => setAmount(v.replace(/[^\d.]/g, '').slice(0, 12))}
              keyboardType="decimal-pad"
              inputMode="decimal"
              prefix={currency}
              error={errors.amount}
            />
          </View>
          <View style={{ flex: 1 }}>
            <DateField label={t.date} value={date} onChange={setDate} max={todayIso()} error={errors.date} />
          </View>
        </View>
        <TextField label={t.titleOptional} value={title} onChangeText={setTitle} placeholder={t.titlePlaceholder} maxLength={80} />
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
