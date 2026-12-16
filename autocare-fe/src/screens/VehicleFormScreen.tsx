import { UpgradeNotice } from '@/components/vehicle/UpgradeNotice';
import { PLAN_LIMITS } from '@/redux/slices/settingsSlice';
import { useVehicles } from '@/hooks/useVehicles';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Save } from 'lucide-react-native';
import { useAppSelector } from '@/redux/hooks';
import { useUi } from '@/hooks/useUi';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { space } from '@/design/tokens';
import { fmt } from '@/i18n/ui';
import { RootStackParamList } from '@/navigation/types';
import { errorMessage, useDataActions } from '@/data/useDataActions';
import {
  FUEL_TYPES,
  FuelType,
  VEHICLE_CATEGORIES,
  VehicleCategory,
  categoryLabel,
  fuelLabel,
  normaliseRegistration,
  vehicleCategory,
} from '@/utils/vehicle';
import type { VehiclePayload } from '@/types/vehicle';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormCard } from '@/components/ui/FormCard';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TextField } from '@/components/ui/TextField';
import { SelectField } from '@/components/ui/SelectField';
import { DateField } from '@/components/ui/DateField';
import { ComboField } from '@/components/ui/ComboField';
import { VehicleIllustration } from '@/components/vehicle/VehicleIllustration';
import { catalogBrands, catalogModels } from '@/domain/vehicleCatalog';
import { vehicleBodyStyle } from '@/domain/bodyStyle';
import { useTheme } from '@/hooks/useTheme';
import { VehiclePicture } from '@/components/vehicle/VehiclePicture';
import { pickVehiclePhoto } from '@/utils/vehiclePhoto';
import { ImagePlus, Trash2 } from 'lucide-react-native';
import { radius } from '@/design/tokens';
import { EmptyState, ListSkeleton } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { CarFront } from 'lucide-react-native';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Errors = Partial<Record<'registration' | 'make' | 'model' | 'year' | 'mileage', string>>;

const digits = (s: string) => s.replace(/[^\d]/g, '');

function VehicleForm() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<RootStackParamList, 'VehicleForm'>>();
  const t = useUi();
  const toast = useToast();
  const actions = useDataActions();
  const { isMobile } = useBreakpoint();
  const vehicles = useVehicles();
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  const editId = route.params?.vehicleId;
  const shared = route.params?.sharedVehicle;
  const existing = shared ?? (editId ? vehicles.find((v) => v.id === editId) : undefined);

  // A new vehicle can arrive prefilled from a link (the marketing site's set-up demo).
  const pre = existing ? undefined : route.params;
  const preKm = pre?.mileage && /^\d{1,7}$/.test(pre.mileage) ? pre.mileage : '';
  const [category, setCategory] = useState<VehicleCategory>(existing ? vehicleCategory(existing) : pre?.type ? vehicleCategory({ vehicleType: pre.type }) : 'CAR');
  const [registration, setRegistration] = useState(existing?.registrationNumber ?? '');
  const [make, setMake] = useState(existing?.brand ?? (pre?.brand ?? '').slice(0, 60));
  const [model, setModel] = useState(existing?.model ?? (pre?.model ?? '').slice(0, 60));
  const [year, setYear] = useState(existing?.year ? String(existing.year) : '');
  const [fuel, setFuel] = useState<FuelType | null>((existing?.fuelType as FuelType) ?? null);
  const [mileage, setMileage] = useState(existing ? String(existing.mileage) : preKm);
  const [nickname, setNickname] = useState(() => {
    if (!existing) return '';
    const auto = [existing.brand, existing.model].filter(Boolean).join(' ');
    return existing.name && existing.name !== auto ? existing.name : '';
  });
  const [licence, setLicence] = useState(existing?.licenseExpiry ?? '');
  const [insurance, setInsurance] = useState(existing?.insuranceExpiry ?? '');
  const [emission, setEmission] = useState(existing?.emissionTestExpiry ?? '');
  const [serviceDate, setServiceDate] = useState(existing?.serviceReminderDate ?? '');
  const [limitReached, setLimitReached] = useState(false);
  const accountPlan = useAppSelector((s) => s.vehicles.accountPlan);
  const [photo, setPhoto] = useState<string | null>(existing?.photo ?? null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const maxYear = new Date().getFullYear() + 1;
  const guestBlocked = isGuest && !existing && vehicles.length >= 1;

  const segments = useMemo(() => VEHICLE_CATEGORIES.map((c) => ({ value: c, label: categoryLabel(c, t) })), [t]);
  const { c } = useTheme();
  const brandOptions = useMemo(() => catalogBrands(category).map((value) => ({ value })), [category]);
  const modelOptions = useMemo(
    () =>
      catalogModels(category, make).map((m) => ({
        value: m.name,
        leading: <VehicleIllustration bodyStyle={m.style} brand={make} model={m.name} width={52} />,
      })),
    [category, make]
  );
  const previewStyle = vehicleBodyStyle({ vehicleType: category, brand: make, model });
  const fuelOptions = useMemo(() => FUEL_TYPES.map((f) => ({ value: f, label: fuelLabel(f, t) ?? f })), [t]);

  const validate = (): { payload: VehiclePayload } | null => {
    const next: Errors = {};
    const reg = normaliseRegistration(registration);
    if (!reg) next.registration = t.registrationInvalid;
    if (!make.trim()) next.make = t.required;
    if (!model.trim()) next.model = t.required;
    const y = parseInt(year, 10);
    if (!Number.isFinite(y) || y < 1950 || y > maxYear) next.year = fmt(t.yearInvalid, { max: maxYear });
    const km = parseInt(digits(mileage), 10);
    if (!Number.isFinite(km) || km < 0 || km > 10_000_000) next.mileage = t.mileageInvalid;
    else if (existing && km < existing.mileage) next.mileage = fmt(t.mileageMustIncrease, { min: existing.mileage });
    setErrors(next);
    if (Object.keys(next).length > 0 || !reg) return null;
    const autoName = `${make.trim()} ${model.trim()}`.trim();
    return {
      payload: {
        name: nickname.trim() || autoName,
        registrationNumber: reg,
        vehicleType: category,
        brand: make.trim(),
        model: model.trim(),
        year: y,
        mileage: km,
        fuelType: fuel,
        licenseExpiry: licence,
        insuranceExpiry: insurance,
        emissionTestExpiry: emission,
        serviceReminderDate: serviceDate,
      },
    };
  };

  const save = async () => {
    setFormError(null);
    const result = validate();
    if (!result) {
      setFormError(t.fixErrors);
      return;
    }
    setSaving(true);
    try {
      let saved = await actions.saveVehicle({ ...result.payload, photo: existing?.photo ?? null }, existing?.id);
      if (!shared && photo !== (existing?.photo ?? null)) {
        try {
          saved = await actions.setVehiclePhoto(saved, photo);
        } catch {
          // The vehicle itself is saved; say so plainly rather than failing the whole form.
          toast(t.photoSaveFailed);
        }
      }
      toast(t.vehicleSaved);
      if (existing) navigation.goBack();
      else navigation.replace('VehicleDetail', { vehicleId: saved.id });
    } catch (e) {
      if ((e as { code?: string })?.code === 'VEHICLE_LIMIT') setLimitReached(true);
      else setFormError(errorMessage(e, t.errorBody));
    } finally {
      setSaving(false);
    }
  };

  if (limitReached) return <UpgradeNotice atProLimit={accountPlan !== 'free'} />;

  if (editId && !existing) {
    return (
      <Screen back title={t.editVehicle} narrow>
        <EmptyState icon={CarFront} title={t.vehicleNotFound} actionLabel={t.myVehicles} onAction={() => navigation.navigate('Vehicles')} />
      </Screen>
    );
  }

  if (guestBlocked) {
    return (
      <Screen back title={t.addVehicle} narrow>
        <EmptyState icon={CarFront} title={t.addVehicle} body={t.guestLimitBody} />
      </Screen>
    );
  }

  const saveButton = <Button label={t.saveVehicle} icon={Save} onPress={save} loading={saving} fullWidth />;

  return (
    <Screen
      back
      narrow
      title={existing ? t.editVehicle : t.addVehicle}
      subtitle={t.vehicleInformation}
      crumbs={[t.myVehicles, existing ? t.editVehicle : t.addVehicle]}
      footer={isMobile ? saveButton : undefined}
    >
      <FormCard>
        <AppText variant="label" style={{ marginBottom: space[2] }}>
          {t.vehicleCategory}
        </AppText>
        <SegmentedControl segments={segments} value={category} onChange={(next) => {
          if (next === category) return;
          setCategory(next);
          setMake('');
          setModel('');
        }} accessibilityLabel={t.vehicleCategory} />
        {/* The vehicle's photo, or a live drawing of the chosen make and model. */}
        <View style={{ marginTop: space[4], minHeight: 120, borderRadius: radius.card, backgroundColor: c.heroStart, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: photo ? space[3] : 0 }}>
          {photo ? (
            <VehiclePicture vehicle={{ vehicleType: category, brand: make, model, photo }} width={240} />
          ) : (
            <VehicleIllustration bodyStyle={previewStyle} brand={make} model={model} width={240} />
          )}
        </View>
        {!shared && <>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], marginTop: space[3] }}>
          <Button
            variant="secondary"
            icon={ImagePlus}
            label={photo ? t.changePhoto : t.addPhoto}
            onPress={async () => {
              setPhotoError(null);
              const r = await pickVehiclePhoto();
              if (r === 'permission') setPhotoError(t.photoPermission);
              else if (r === 'tooLarge') setPhotoError(t.photoTooLarge);
              else if (r) setPhoto(r);
            }}
          />
          {photo && <Button variant="ghost" icon={Trash2} label={t.removePhoto} onPress={() => setPhoto(null)} />}
        </View>
        <AppText variant="caption" color={photoError ? 'dangerText' : 'textMuted'} style={{ marginTop: space[2] }}>
          {photoError ?? t.vehiclePhotoHint}
        </AppText>
        </>}
        <View style={{ height: space[5] }} />
        <TextField
          label={t.registrationNumber}
          value={registration}
          onChangeText={setRegistration}
          onBlur={() => {
            const n = normaliseRegistration(registration);
            if (n) setRegistration(n);
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          hint={t.registrationHint}
          error={errors.registration}
          maxLength={24}
        />
        <View style={{ flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? 0 : space[4] }}>
          <View style={{ flex: 1 }}>
            <ComboField
              label={t.make}
              value={make}
              options={brandOptions}
              onChange={(v) => {
                // A new make keeps the model only if that make also lists it.
                if (v !== make && !catalogModels(category, v).some((m) => m.name.toLowerCase() === model.toLowerCase())) setModel('');
                setMake(v);
              }}
              placeholder={t.pickMake}
              error={errors.make}
            />
          </View>
          <View style={{ flex: 1 }}>
            <ComboField
              label={t.model}
              value={model}
              options={modelOptions}
              onChange={setModel}
              placeholder={make ? t.pickModel : t.pickMakeFirst}
              disabled={!make}
              error={errors.model}
            />
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: space[4] }}>
          <View style={{ flex: 1 }}>
            <TextField
              label={t.year}
              value={year}
              onChangeText={(v) => setYear(digits(v).slice(0, 4))}
              keyboardType="number-pad"
              inputMode="numeric"
              error={errors.year}
            />
          </View>
          <View style={{ flex: 1 }}>
            <SelectField label={t.fuelType} value={fuel} options={fuelOptions} onChange={setFuel} placeholder={t.optional} />
          </View>
        </View>
        <TextField
          label={t.mileageKm}
          value={mileage}
          onChangeText={(v) => setMileage(digits(v).slice(0, 8))}
          keyboardType="number-pad"
          inputMode="numeric"
          suffix={t.km}
          error={errors.mileage}
        />
        <TextField label={t.nickname} optionalLabel={t.optional} value={nickname} onChangeText={setNickname} hint={t.nicknameHint} maxLength={60} />
      </FormCard>

      <AppText variant="title" style={{ marginTop: space[6], marginBottom: space[3] }}>
        {t.renewalDates}
      </AppText>
      <FormCard>
        <View style={{ flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? 0 : space[4] }}>
          <View style={{ flex: 1 }}>
            <DateField label={t.revenueLicence} value={licence} onChange={setLicence} optionalLabel={t.optional} />
          </View>
          <View style={{ flex: 1 }}>
            <DateField label={t.insurance} value={insurance} onChange={setInsurance} optionalLabel={t.optional} />
          </View>
        </View>
        <View style={{ flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? 0 : space[4] }}>
          <View style={{ flex: 1 }}>
            <DateField label={t.emissionTest} value={emission} onChange={setEmission} optionalLabel={t.optional} />
          </View>
          <View style={{ flex: 1 }}>
            <DateField label={t.nextServiceDate} value={serviceDate} onChange={setServiceDate} optionalLabel={t.optional} />
          </View>
        </View>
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

/**
 * The form seeds its fields from the vehicle once, on mount. Opening the edit page
 * straight from a link (or a reload) mounts it before the vehicle list has loaded, so
 * wait for the vehicle, and remount if a different one is opened.
 */
export default function VehicleFormScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'VehicleForm'>>();
  const t = useUi();
  const editId = route.params?.vehicleId;
  const target = useAppSelector((s) => s.vehicles.vehicles.find((v) => v.id === editId));
  const count = useAppSelector((s) => s.vehicles.vehicles.length);
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  const plan = useAppSelector((s) => s.vehicles.accountPlan);
  const plus = useAppSelector(s => s.vehicles.attachmentPolicy?.tier === 'homePlus') && plan === 'family';
  const loading = useAppSelector((s) => !s.auth.isGuest && !s.vehicles.loaded);
  if (target?.locked) return <UpgradeNotice locked />;
  if (!editId && !isGuest && count >= (plus ? 10 : PLAN_LIMITS[plan])) return <UpgradeNotice atProLimit={plan !== 'free'} />;
  if (loading && !target) {
    return (
      <Screen back title={t.editVehicle} narrow>
        <ListSkeleton />
      </Screen>
    );
  }
  return <VehicleForm key={editId ?? 'new'} />;
}
