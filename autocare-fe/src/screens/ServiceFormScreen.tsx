import { useVehicles } from '@/hooks/useVehicles';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CarFront, Save, Trash2 } from 'lucide-react-native';
import { useAppSelector } from '@/redux/hooks';
import { useUi } from '@/hooks/useUi';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { space } from '@/design/tokens';
import { fmt } from '@/i18n/ui';
import { RootStackParamList } from '@/navigation/types';
import { errorMessage, useDataActions } from '@/data/useDataActions';
import { SERVICE_CATEGORIES, ServiceCategory, serviceCategoryLabel } from '@/domain/services';
import { todayIso } from '@/utils/format';
import { vehicleDisplayName } from '@/utils/vehicle';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormCard } from '@/components/ui/FormCard';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { DateField } from '@/components/ui/DateField';
import { FieldShell, TextField } from '@/components/ui/TextField';
import { SavedReceipt } from '@/components/ui/SavedReceipt';
import { ServiceNotesField } from '@/components/ui/ServiceNotesField';
import { readServiceNote, writeServiceNote } from '@/domain/serviceNotes';
import { SelectField } from '@/components/ui/SelectField';
import { PickedFile, UploadField, pickImages } from '@/components/ui/UploadField';
import { EmptyState } from '@/components/ui/Feedback';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Errors = Partial<Record<'vehicle' | 'date' | 'mileage' | 'categories' | 'cost', string>>;

const digits = (s: string) => s.replace(/[^\d]/g, '');

export default function ServiceFormScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<RootStackParamList, 'ServiceForm'>>();
  const t = useUi();
  const toast = useToast();
  const confirm = useConfirm();
  const actions = useDataActions();
  const { isMobile } = useBreakpoint();
  const vehicles = useVehicles();
  const records = useAppSelector((s) => s.maintenance.records);
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  const { accountPlan, proUntil } = useAppSelector((s) => s.vehicles);
  const [savedRecordId, setSavedRecordId] = useState(route.params?.recordId);
  const documents = useAppSelector((s) => s.documents.documents);
  const attached = useMemo(() => savedRecordId
    ? documents.filter((d) => d.recordId === savedRecordId) : [], [documents, savedRecordId]);
  const attachedCount = attached.length;
  const hasPro = !isGuest && accountPlan === 'family' && !!proUntil && Date.parse(proUntil) > Date.now();
  const receiptLimit = hasPro ? 5 : 1;
  const currency = useAppSelector((s) => s.settings.currency);
  const existing = savedRecordId ? records.find((r) => r.id === savedRecordId) : undefined;

  const [vehicleId, setVehicleId] = useState<string | null>(existing?.vehicleId ?? route.params?.vehicleId ?? vehicles[0]?.id ?? null);
  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const [date, setDate] = useState(existing?.serviceDate ?? todayIso());
  const [mileage, setMileage] = useState(existing ? String(existing.mileage) : vehicle ? String(vehicle.mileage) : '');
  const [categories, setCategories] = useState<ServiceCategory[]>((existing?.categories as ServiceCategory[]) ?? []);
  const [garage, setGarage] = useState(existing?.garageName ?? '');
  const [cost, setCost] = useState(existing ? String(existing.cost) : '');
  const [notes, setNotes] = useState(() => readServiceNote(existing?.notes ?? ''));
  const [receipts, setReceipts] = useState<PickedFile[]>([]);
  const remainingSlots = Math.max(0, receiptLimit - attachedCount - receipts.length);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState(false);

  const vehicleOptions = useMemo(
    () => vehicles.map((v) => ({ value: v.id, label: vehicleDisplayName(v), description: v.registrationNumber })),
    [vehicles]
  );
  const chipOptions = useMemo(() => SERVICE_CATEGORIES.map((c) => ({ value: c, label: serviceCategoryLabel(c, t) })), [t]);

  const pick = async (replaceAt?: number) => {
    if (picking || saving) return;
    const slots = replaceAt === undefined ? remainingSlots : 1;
    if (!slots) return;
    setReceiptError(null);
    setPicking(true);
    try {
      const results = await pickImages(slots);
      const files = results.filter((r): r is PickedFile => typeof r === 'object');
      if (results.includes('permission')) setReceiptError(t.photoPermission);
      else if (results.includes('count')) setReceiptError(fmt(t.receiptSelectionLimit, { count: slots }));
      else if (results.includes('type') || results.includes('size')) setReceiptError(t.receiptFormats);
      if (!files.length) return;
      setReceipts((prior) => replaceAt === undefined ? [...prior, ...files] :
        prior.map((file, index) => index === replaceAt ? files[0] : file));
    } finally {
      setPicking(false);
    }
  };

  const save = async () => {
    if (picking || saving) return;
    setFormError(null);
    if (receipts.length && attachedCount + receipts.length > receiptLimit) {
      setReceiptError(hasPro ? t.receiptProLimit : t.receiptFreeLimit);
      return;
    }
    const next: Errors = {};
    if (!vehicle) next.vehicle = t.selectVehicle;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) next.date = t.dateInvalid;
    else if (date > todayIso()) next.date = t.dateFuture;
    const km = parseInt(digits(mileage), 10);
    if (!Number.isFinite(km) || km > 10_000_000) next.mileage = t.mileageInvalid;
    if (categories.length === 0) next.categories = t.pickServiceType;
    const amount = cost.trim() === '' ? 0 : Number(cost.replace(/,/g, ''));
    if (!Number.isFinite(amount) || amount < 0 || amount > 100_000_000) next.cost = t.costInvalid;
    setErrors(next);
    if (Object.keys(next).length > 0 || !vehicle) {
      setFormError(t.fixErrors);
      return;
    }
    setSaving(true);
    try {
      const saved = await actions.saveRecord(
        vehicle.id,
        {
          serviceType: categories.map((c) => serviceCategoryLabel(c, t)).join(', ').slice(0, 60),
          serviceDate: date,
          mileage: km,
          cost: amount,
          notes: writeServiceNote(notes.text, notes.formatted),
          garageName: garage.trim() || null,
          categories,
        },
        savedRecordId
      );
      setSavedRecordId(saved.id);
      // A higher reading than the odometer on file moves the vehicle forward too.
      if (km > vehicle.mileage) await actions.updateMileage(vehicle, km).catch(() => undefined);
      // Send one image per request to keep the existing per-file request budget.
      // Keep failures queued and reuse the saved record when the user retries.
      for (const receipt of receipts) {
        setProgress(0);
        try {
          await actions.uploadDocument(
            vehicle.id,
            {
              type: 'RECEIPT',
              fileData: `data:${receipt.mimeType};base64,${receipt.base64}`,
              mimeType: receipt.mimeType,
              recordId: saved.id,
            },
            setProgress
          );
          setReceipts((prior) => prior.slice(1));
        } catch {
          setReceiptError(t.receiptSomeFailed);
          setProgress(null);
          return;
        }
      }
      toast(t.serviceSaved);
      navigation.goBack();
    } catch (e) {
      setFormError(errorMessage(e, t.errorBody));
      setProgress(null);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    const ok = await confirm({ title: t.deleteServiceTitle, body: t.deleteServiceBody, confirmLabel: t.deleteConfirm, destructive: true });
    if (!ok) return;
    try {
      await actions.deleteRecord(existing.vehicleId, existing.id);
      toast(t.serviceDeleted);
      navigation.goBack();
    } catch (e) {
      toast(errorMessage(e, t.errorBody), 'error');
    }
  };

  const title = existing ? t.editServiceTitle : t.addServiceTitle;

  if (vehicles.length === 0) {
    return (
      <Screen back narrow title={title}>
        <EmptyState icon={CarFront} title={t.noVehiclesTitle} body={t.noVehiclesBody} actionLabel={t.addVehicle} onAction={() => navigation.replace('VehicleForm')} />
      </Screen>
    );
  }

  const saveButton = (
    <Button
      label={progress != null ? fmt(t.uploadingReceipt, { pct: Math.round(progress) }) : t.saveServiceRecord}
      icon={Save}
      onPress={save}
      loading={saving} disabled={picking}
      fullWidth
    />
  );

  return (
    <Screen back narrow title={title} subtitle={t.addServiceSub} crumbs={[t.myVehicles, title]} footer={isMobile ? saveButton : undefined}>
      <FormCard>
        <SelectField
          label={t.vehicle}
          value={vehicleId}
          options={vehicleOptions}
          onChange={(id) => {
            setVehicleId(id);
            const v = vehicles.find((x) => x.id === id);
            if (v && !existing) setMileage(String(v.mileage));
          }}
          placeholder={t.selectVehicle}
          error={errors.vehicle}
        />
        <View style={{ flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? 0 : space[4] }}>
          <View style={{ flex: 1 }}>
            <DateField label={t.serviceDate} value={date} onChange={setDate} max={todayIso()} error={errors.date} />
          </View>
          <View style={{ flex: 1 }}>
            <TextField
              label={t.mileage}
              value={mileage}
              onChangeText={(v) => setMileage(digits(v).slice(0, 8))}
              keyboardType="number-pad"
              inputMode="numeric"
              suffix={t.km}
              error={errors.mileage}
            />
          </View>
        </View>
        <FieldShell label={t.serviceType} hint={t.serviceTypeHint} error={errors.categories}>
          <ChipGroup options={chipOptions} selected={categories} onChange={setCategories} multiple accessibilityLabel={t.serviceType} />
        </FieldShell>
        <View style={{ flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? 0 : space[4] }}>
          <View style={{ flex: 1 }}>
            <TextField label={t.garageName} optionalLabel={t.optional} value={garage} onChangeText={setGarage} placeholder={t.garagePlaceholder} maxLength={80} />
          </View>
          <View style={{ flex: 1 }}>
            <TextField
              label={fmt(t.costLkr, { currency })}
              value={cost}
              onChangeText={(v) => setCost(v.replace(/[^\d.]/g, '').slice(0, 12))}
              keyboardType="decimal-pad"
              inputMode="decimal"
              prefix={currency}
              error={errors.cost}
            />
          </View>
        </View>
        <ServiceNotesField value={notes.text} formatted={notes.formatted}
          onChange={(text, formatted) => setNotes({ text, formatted })} />
        <FieldShell label={t.serviceReceiptPhotos} hint={hasPro ? t.receiptProLimit : t.receiptFreeLimit} error={receiptError}>
          {attachedCount > 0 && (
            <AppText variant="caption" color="textMuted">{fmt(t.receiptAttachedCount, { count: attachedCount })}</AppText>
          )}
          {attached.map((doc, index) => (
            <SavedReceipt key={doc.id} document={doc} isGuest={isGuest}
              label={fmt(t.savedReceiptPhoto, { count: index + 1 })} />
          ))}
          {receipts.map((receipt, index) => (
            <UploadField
              key={index}
              label={fmt(t.receiptPhotoNumber, { count: attachedCount + index + 1 })}
              hint={t.receiptFormats}
              file={receipt}
              onPick={() => pick(index)}
              onRemove={() => setReceipts((prior) => prior.filter((_, i) => i !== index))}
              progress={index === 0 ? progress : null}
              busy={picking || saving}
            />
          ))}
          {remainingSlots > 0 && (
            <UploadField
              label={hasPro ? t.addReceiptPhotos : t.addReceipt}
              hint={t.receiptFormats}
              file={null}
              onPick={() => pick()}
              onRemove={() => {}}
              busy={picking || saving}
            />
          )}
        </FieldShell>
      </FormCard>
      {formError && (
        <AppText variant="small" color="dangerText" style={{ marginTop: space[4] }} accessibilityLiveRegion="polite">
          {formError}
        </AppText>
      )}
      <View style={{ flexDirection: isMobile ? 'column' : 'row-reverse', gap: space[3], marginTop: space[6] }}>
        {!isMobile && <View style={{ minWidth: 240 }}>{saveButton}</View>}
        {existing && <Button label={t.delete} icon={Trash2} variant="dangerGhost" onPress={remove} />}
      </View>
    </Screen>
  );
}
