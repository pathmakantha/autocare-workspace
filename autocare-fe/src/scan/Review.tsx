import React, { useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, UNSTABLE_usePreventRemove as usePreventRemove } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { randomUUID } from 'expo-crypto';
import { isAxiosError } from 'axios';
import { CheckSquare, Square } from 'lucide-react-native';
import { RootStackParamList } from '@/navigation/types';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { useVehicles } from '@/hooks/useVehicles';
import { useAppSelector } from '@/redux/hooks';
import { guestStorage } from '@/redux/store';
import { useRefreshAccount } from '@/data/AccountDataContext';
import { saveScan } from '@/data/saveScan';
import { fmt } from '@/i18n/ui';
import { SERVICE_CATEGORIES, ServiceCategory, serviceCategoryLabel } from '@/domain/services';
import { normaliseRegistration, vehicleDisplayName } from '@/utils/vehicle';
import { formatDate, formatKm, formatMoney, todayIso } from '@/utils/format';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { DateField } from '@/components/ui/DateField';
import { FormCard } from '@/components/ui/FormCard';
import { SelectField } from '@/components/ui/SelectField';
import { FieldShell, TextField } from '@/components/ui/TextField';
import type { Confirmation, Effects } from './confirmation';
import { PhotoPreview, SourceLine } from './PhotoPreview';
import { Photo, Crop } from './photo';
import { recognize, ScanKind, ScanOutput, validDay } from './recognize';

function Choice({ value, label, onChange }: { value: boolean; label: string; onChange: (value: boolean) => void }) {
  const { c } = useTheme();
  const Icon = value ? CheckSquare : Square;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 10 }}
    >
      <Icon size={22} color={value ? c.accent : c.textMuted} />
      <AppText style={{ flex: 1 }}>{label}</AppText>
    </Pressable>
  );
}

const plateKey = (input: string) => normaliseRegistration(input) ?? input.trim().toUpperCase();
const kinds: ScanKind[] = ['meter', 'service', 'licence', 'driver', 'receipt'];
type Props = {
  result: ScanOutput;
  photo: Photo;
  contextId?: string;
  changing: boolean;
  transform: (crop?: Crop) => void;
  replace: () => void;
  onSaved: (vehicleId: string, summary: string) => void;
};

export function Review({ result, photo, contextId, changing, transform, replace, onSaved }: Props) {
  const t = useUi();
  const s = t.scan;
  const { c } = useTheme();
  const confirm = useConfirm();
  const vehicles = useVehicles();
  const records = useAppSelector((state) => state.maintenance.records);
  const currency = useAppSelector((state) => state.settings.currency);
  const refresh = useRefreshAccount();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(() => recognize(result.lines ?? []));
  const [vehicleId, setVehicleId] = useState(() => {
    const matches = vehicles.filter((v) => draft.plate && plateKey(draft.plate) === plateKey(v.registrationNumber));
    if (contextId && vehicles.some((v) => v.id === contextId)) return contextId;
    if (matches.length === 1) return matches[0].id;
    return vehicles.length === 1 ? vehicles[0].id : null;
  });
  const v = vehicles.find((row) => row.id === vehicleId);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [notes, setNotes] = useState('');
  const [flags, setFlags] = useState<Partial<Record<string, boolean>>>({});
  const [retry, setRetry] = useState<{ body: Confirmation; id: string; summary: string; guest: boolean }>();
  const lock = useRef(false);
  const { kind, date, mileage, cost, categories, plate } = draft;
  const service = kind === 'service',
    meter = kind === 'meter',
    driver = kind === 'driver';
  const licence = kind === 'licence',
    receipt = kind === 'receipt';
  const labels: Record<ScanKind, string> = {
    meter: s.meter,
    service: s.service,
    driver: t.docDrivingLicence,
    licence: t.revenueLicence,
    receipt: s.receipt,
  };
  const today = todayIso();
  const dateOK = validDay(date);
  const old = licence && dateOK && (date < today || (!!v?.licenseExpiry && date < v.licenseExpiry));
  const renew = licence && dateOK && date !== v?.licenseExpiry && (flags.renew ?? !old);
  const keep = receipt || !!flags.keep;
  const km = Number(mileage);
  const kmOK = /^\d{1,8}$/.test(mileage) && km <= 10_000_000;
  const higher = !!v && kmOK && km > v.mileage;
  const raise = higher && (meter || (service && flags.raise));
  const jump = !!raise && !!v?.mileage && km - v.mileage > 10000;
  const amount = Number(cost.replace(/,/g, ''));
  const amountOK = /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(cost) && amount <= 100_000_000;
  const mismatch = !driver && !!draft.detectedPlate && !!v && plateKey(plate) !== plateKey(v.registrationNumber);
  const differentCurrency = service && !!draft.currency && draft.currency !== currency;
  const duplicate =
    service &&
    records.find((r) => r.vehicleId === v?.id && r.mileage === km && r.serviceDate === date && r.cost === amount);
  const uncertain = !!kind && !receipt && Object.values(draft.sources).some((l) => l.confidence < 65);
  const type = categories
    .map((k) => serviceCategoryLabel(k, t))
    .join(', ')
    .slice(0, 60);
  const update = (patch: Partial<typeof draft>) => {
    setDirty(true);
    setMessage('');
    setDraft({ ...draft, ...patch });
    setFlags((oldFlags) => ({
      ...oldFlags,
      duplicate: false,
      verified: false,
      jump: false,
      currency: false,
      miles: false,
      ...(patch.date !== undefined ? { override: false } : {}),
      ...(patch.mileage !== undefined ? { raise: false } : {}),
    }));
  };
  const discard = async () => !dirty || confirm({ title: s.discard, body: s.discardHint, destructive: true });
  usePreventRemove(dirty || busy || !!retry, ({ data }) => {
    if (busy) return;
    const ok = retry ? confirm({ title: t.cancel, body: retry.guest ? t.guestSaveError : s.retry }) : discard();
    void ok.then((leave) => {
      if (leave) navigation.dispatch(data.action);
    });
  });
  const options = useMemo(
    () => vehicles.map((row) => ({ value: row.id, label: vehicleDisplayName(row) + ' · ' + row.registrationNumber })),
    [vehicles]
  );
  const choice = (name: string, label: string, value = !!flags[name]) => (
    <Choice
      label={label}
      value={value}
      onChange={(checked) => {
        setDirty(true);
        setMessage('');
        setFlags({ ...flags, [name]: checked });
      }}
    />
  );
  const source = (name: keyof typeof draft.sources, values: string[]) => {
    const line = draft.sources[name];
    return (
      <>
        {line && <SourceLine photo={photo} line={line} />}
        {line && line.confidence < 65 && (
          <AppText color="warningText" variant="label">
            {s.check}
          </AppText>
        )}
        {values.length > 1 && (
          <View style={{ marginBottom: 8, gap: 6 }}>
            <AppText color="warningText" variant="label">
              {s.check}
            </AppText>
            <ChipGroup
              options={values
                .slice(0, 6)
                .map((value) => ({ value, label: name === 'date' ? formatDate(value, t, { year: true }) : value }))}
              selected={[draft[name]]}
              onChange={([value]) => update({ [name]: value })}
            />
          </View>
        )}
      </>
    );
  };
  function reviewIssue(): string {
    if (!kind) return s.unsure;
    if (!v) return t.selectVehicle;
    if (mismatch) return s.mismatch;
    if ((meter || service) && !kmOK) return t.mileageInvalid;
    if (meter && !higher) return s.increase;
    if ((service || licence || driver) && !dateOK) return t.dateInvalid;
    if (service && date > today) return t.dateFuture;
    if (service && !categories.length) return t.pickServiceType;
    if (service && !amountOK) return t.costInvalid;
    if (service && draft.quote && !flags.completed) return s.completed;
    if (differentCurrency && !flags.currency) return s.currency + ' ' + currency;
    if (duplicate && !flags.duplicate) return s.duplicate;
    if ((meter || service) && draft.miles && !flags.miles) return s.check;
    if (jump && !flags.jump) return s.check;
    if (old && renew && !flags.override) return s.archive;
    if (((licence && !renew) || (driver && !flags.remind)) && !keep) return s.choose;
    if (uncertain && !flags.verified) return s.check;
    return '';
  }
  const issue = reviewIssue();
  const details = [
    v?.registrationNumber,
    service && type,
    service && formatDate(date, t, { year: true }),
    service && formatMoney(amount, currency, Number.isInteger(amount) ? 0 : 2),
    raise && v && formatKm(v.mileage, t) + ' → ' + formatKm(km, t) + ' (+' + formatKm(km - v.mileage, t) + ')',
    service && !raise && formatKm(km, t),
    service && !raise && s.unchanged,
    licence &&
      renew &&
      (formatDate(v?.licenseExpiry, t, { year: true }) || '—') + ' → ' + formatDate(date, t, { year: true }),
    driver && flags.remind && t.createReminder + ' · ' + formatDate(date, t, { year: true }),
    keep &&
      (kind === 'service' || receipt ? t.docReceipt : labels[kind!] + ' · ' + formatDate(date, t, { year: true })),
  ]
    .filter(Boolean)
    .join(' · ');

  function effects(): Effects {
    if (meter) return { kind: 'meter', mileage: km, expectedMileage: v!.mileage };
    if (receipt) return { kind: 'receipt', photo: photo.uri };
    const file = keep ? photo.uri : undefined;
    if (service)
      return {
        kind: 'service',
        photo: file,
        expectedMileage: raise ? v!.mileage : undefined,
        allowDuplicate: !!duplicate && !!flags.duplicate,
        record: {
          serviceType: type,
          mileage: km,
          serviceDate: date,
          categories,
          cost: amount,
          garageName: draft.garage.trim() || null,
          notes: notes.trim(),
        },
      };
    const meta = {
      expiry: date,
      photo: file,
      issuer: keep ? draft.issuer.trim() : undefined,
      referenceNumber: keep ? draft.reference.trim() : undefined,
    };
    return driver
      ? { kind: 'driver', ...meta, reminderTitle: flags.remind ? t.docDrivingLicence : undefined }
      : {
          kind: 'licence',
          ...meta,
          expectedExpiry: renew ? v!.licenseExpiry || null : undefined,
          override: !!flags.override,
        };
  }

  const save = async () => {
    if (changing || lock.current || (!retry && (issue || !v))) return;
    lock.current = true;
    setBusy(true);
    setMessage('');
    let pending = retry;
    try {
      pending ??= {
        id: v!.id,
        summary: details,
        guest: false,
        body: { ...effects(), requestId: randomUUID(), registration: v!.registrationNumber },
      };
      if (pending.guest) {
        await guestStorage.retry();
        if (!(await guestStorage.flush())) throw Error('storage');
      } else await saveScan(pending.id, pending.body);
      onSaved(pending.id, pending.summary);
    } catch (e) {
      const status = isAxiosError(e) ? e.response?.status : undefined;
      if (!pending) {
        setMessage(s.saveError);
      } else if (e instanceof Error && e.message === 'storage') {
        setRetry({ ...pending, guest: true });
      } else if (isAxiosError(e) && (!status || status >= 500 || status === 408)) {
        setRetry(pending);
      } else {
        setRetry(undefined);
        if (status === 409 || (e instanceof Error && e.message === 'conflict')) {
          if (status) await refresh();
          setFlags({ renew: false });
          setMessage(s.conflict);
        } else setMessage(status === 404 ? t.featureUnavailableBody : s.saveError);
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen narrow back title={s.review}>
        <View pointerEvents={busy || retry || changing ? 'none' : 'auto'}>
          <PhotoPreview
            photo={photo}
            reading={false}
            replace={async () => {
              if (await discard()) replace();
            }}
            change={async (crop) => {
              if (await discard()) transform(crop);
            }}
          />
          <FormCard>
            {(!kind || result.error) && (
              <AppText color="warningText" style={{ marginBottom: 12 }}>
                {result.error ? s.failed : s.unsure}
              </AppText>
            )}
            <SelectField
              label={s.type}
              value={kind ?? null}
              placeholder={s.type}
              options={kinds.map((value) => ({ value, label: labels[value] }))}
              onChange={async (value) => {
                if (kind === value || !(await discard())) return;
                setDraft(recognize(result.lines ?? [], value));
                setFlags({});
                setNotes('');
                setDirty(false);
                setMessage('');
              }}
            />
            <SelectField
              label={t.vehicle}
              value={vehicleId}
              options={options}
              placeholder={t.selectVehicle}
              onChange={(id) => {
                setVehicleId(id);
                setFlags({});
                setMessage('');
                setDirty(true);
              }}
            />
            {!driver && !!draft.detectedPlate && (
              <TextField
                label={s.plate}
                value={plate}
                maxLength={24}
                onChangeText={(value) => update({ plate: value })}
                error={mismatch ? s.mismatch : undefined}
              />
            )}
            {driver && (
              <AppText color="textMuted" style={{ marginBottom: 12 }}>
                {s.personal}
              </AppText>
            )}
            {(licence || driver || service) && (
              <>
                {source('date', draft.dates)}
                <DateField
                  label={service ? t.serviceDate : t.expiryDate}
                  value={date}
                  max={service ? today : undefined}
                  onChange={(value) => update({ date: value })}
                  error={date && !dateOK ? t.dateInvalid : service && date > today ? t.dateFuture : undefined}
                />
              </>
            )}
            {(meter || service) && (
              <>
                {source('mileage', draft.readings)}
                <TextField
                  label={meter ? t.mileageKm : t.mileage}
                  value={mileage}
                  maxLength={8}
                  suffix={t.km}
                  onChangeText={(value) => update({ mileage: value })}
                  keyboardType="number-pad"
                  hint={v ? t.currentMileage + ' · ' + formatKm(v.mileage, t) : undefined}
                  error={mileage && !kmOK ? t.mileageInvalid : meter && !higher && v ? s.increase : undefined}
                />
                {draft.miles && choice('miles', s.miles)}
                {service && higher && choice('raise', s.update)}
                {jump && choice('jump', s.jump)}
                {service && !!draft.nextKm && (
                  <AppText color="textMuted">
                    {s.next} · {formatKm(+draft.nextKm, t)}
                  </AppText>
                )}
              </>
            )}
            {service && (
              <>
                <FieldShell label={t.serviceType}>
                  <ChipGroup
                    multiple
                    options={SERVICE_CATEGORIES.map((value) => ({ value, label: serviceCategoryLabel(value, t) }))}
                    selected={categories}
                    onChange={(values: ServiceCategory[]) => update({ categories: values })}
                  />
                </FieldShell>
                {source('cost', draft.prices)}
                <TextField
                  label={fmt(t.costLkr, { currency })}
                  value={cost}
                  keyboardType="decimal-pad"
                  maxLength={15}
                  onChangeText={(value) => update({ cost: value })}
                  error={cost && !amountOK ? t.costInvalid : undefined}
                />
                {differentCurrency && choice('currency', draft.currency + ' · ' + s.currency + ' ' + currency)}
                <TextField
                  label={t.garageName}
                  optionalLabel={t.optional}
                  value={draft.garage}
                  maxLength={80}
                  onChangeText={(value) => update({ garage: value })}
                />
                <TextField
                  label={t.notes}
                  optionalLabel={t.optional}
                  multiline
                  maxLength={2000}
                  value={notes}
                  onChangeText={(value) => {
                    setDirty(true);
                    setNotes(value);
                  }}
                />
                {draft.quote && choice('completed', s.completed)}
                {duplicate && (
                  <>
                    {choice('duplicate', s.duplicate)}
                    <Button
                      label={s.existing}
                      variant="ghost"
                      onPress={() =>
                        navigation.navigate('ServiceForm', { vehicleId: duplicate.vehicleId, recordId: duplicate.id })
                      }
                    />
                  </>
                )}
              </>
            )}
            {licence && (
              <>
                <AppText variant="small" color="textMuted">
                  {t.revenueLicence} · {formatDate(v?.licenseExpiry, t, { year: true }) || '—'}
                </AppText>
                {old && <AppText color="warningText">{s.archive}</AppText>}
                {dateOK && date !== v?.licenseExpiry && choice('renew', s.renew, renew)}
                {old && renew && choice('override', s.override)}
              </>
            )}
            {driver && choice('remind', s.remind)}
            {(service || driver || licence) && choice('keep', s.keep)}
            {keep && (driver || licence) && (
              <>
                <TextField
                  label={t.issuer}
                  value={draft.issuer}
                  maxLength={120}
                  onChangeText={(value) => update({ issuer: value })}
                />
                <TextField
                  label={t.referenceNumber}
                  value={draft.reference}
                  maxLength={80}
                  onChangeText={(value) => update({ reference: value })}
                />
              </>
            )}
            {uncertain && choice('verified', s.verify)}
          </FormCard>
        </View>
      </Screen>
      <View
        style={{
          backgroundColor: c.surface,
          borderTopWidth: 1,
          borderColor: c.border,
          padding: 12,
          paddingBottom: Math.max(12, insets.bottom),
        }}
      >
        <View style={{ alignSelf: 'center', width: '100%', maxWidth: 640, gap: 6 }}>
          {!!message && (
            <AppText variant="small" accessibilityRole="alert" color="dangerText">
              {message}
            </AppText>
          )}
          <AppText
            variant="small"
            accessibilityLiveRegion="polite"
            color={retry ? 'dangerText' : issue ? 'warningText' : 'text'}
          >
            {retry ? (retry.guest ? t.guestSaveError : s.retry) : issue || details}
          </AppText>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              label={t.cancel}
              size="md"
              variant="secondary"
              disabled={busy}
              fullWidth={false}
              style={{ paddingHorizontal: 10 }}
              onPress={() => navigation.goBack()}
            />
            <Button
              label={retry ? t.retry : meter ? t.saveReading : service ? t.saveServiceRecord : t.confirm}
              size="md"
              style={{ flex: 1, paddingHorizontal: 8 }}
              disabled={changing || (!retry && !!issue)}
              loading={busy}
              onPress={save}
            />
          </View>
        </View>
      </View>
    </View>
  );
}
