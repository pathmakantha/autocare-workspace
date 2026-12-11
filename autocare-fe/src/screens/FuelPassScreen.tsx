import { matchesVehicleFuel } from '@/domain/fuelPriceFilter';
import { useVehicles } from '@/hooks/useVehicles';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Fuel, Plus } from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { addFuelLog } from '@/redux/slices/fuelSlice';
import { useTranslation } from '@/hooks/useTranslation';
import { useUi } from '@/hooks/useUi';
import { useTheme } from '@/hooks/useTheme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { fmtMoney, fmtMoneyShort, fmtRate } from '@/utils/currency';
import { formatDate, todayIso } from '@/utils/format';
import { REGIONS } from '@/utils/regions';
import { generateLocalId } from '@/utils/localId';
import { radius, space } from '@/design/tokens';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { EmptyState } from '@/components/ui/Feedback';
import { HeroSurface } from '@/components/ui/HeroSurface';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { FuelPassWalletCard } from '@/components/fuel/FuelPassWalletCard';
import { useFuelPrices } from '@/hooks/useFuelPrices';
import { useFuelQuotas } from '@/hooks/useFuelQuotas';
import { quotaClass, quotaWeekStart } from '@/api/fuelQuotas';

/**
 * Fuel log: fills, cost per km, efficiency and monthly spend, kept on the device.
 * In Sri Lanka it also shows the National Fuel Pass quota and CEYPETCO's current pump
 * prices (read from its price feed; the built-in list is only used until that first loads).
 * The official pass QR is issued by the government app. RiyaLog never makes one up: the
 * user imports their own (FuelPassWalletCard), and only that decoded QR is shown or put in a wallet.
 */
export default function FuelPassScreen() {
  const dispatch = useAppDispatch();
  const { c } = useTheme();
  const t = useTranslation();
  const ui = useUi();
  const toast = useToast();
  const { isDesktop } = useBreakpoint();
  const vehicles = useVehicles();
  const fuelLogs = useAppSelector((s) => s.fuel.logs);
  const settings = useAppSelector((s) => s.settings);
  const unit = settings.distanceUnit === 'km' ? 'km' : 'mi';
  const toDisplayDistance = (km: number) => (settings.distanceUnit === 'km' ? km : km * 0.621371);

  const regionInfo = REGIONS[settings.region] || REGIONS.OTHER;
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const fuelVehicle = vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0];
  const kind = fuelVehicle?.fuelType;
  const electric = kind === 'ELECTRIC';
  const hasFuelPass = regionInfo.features.fuelPass && !electric;
  const live = useFuelPrices(settings.region === 'LK' && !electric);
  const allPrices: [string, number][] = live.prices.length ? live.prices.map((p) => [p.name, p.pricePerLitre]) : (regionInfo.fuelPrices ?? []);
  const fuelPrices = allPrices.filter(([name]) => matchesVehicleFuel(name, kind));
  const priceSince = (name: string) => live.prices.find((p) => p.name === name)?.since;
  const fallback: [string, number | null][] = [['Petrol', null], ['Diesel', null]];
  const fuelTypeOptions: [string, number | null][] = fuelPrices.length ? fuelPrices : fallback.filter(([name]) => matchesVehicleFuel(name, kind));
  if (kind === 'OTHER') fuelTypeOptions.push([t.fuel, null]);
  const shortName = (name: string) => name.replace(' Octane', '');
  const [defaultName, defaultPrice] = fuelTypeOptions[0] ?? ['', null];
  const defaultFuelName = shortName(defaultName);
  const defaultFuelPrice = defaultPrice == null ? '' : String(defaultPrice);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [fFuelType, setFFuelType] = useState(defaultFuelName);
  const [fLitres, setFLitres] = useState('');
  const [fPrice, setFPrice] = useState(defaultFuelPrice);
  const [fOdo, setFOdo] = useState('');
  const [fError, setFError] = useState('');

  const vehicleFuelLogs = useMemo(
    () => (fuelVehicle ? fuelLogs.filter((f) => f.vehicleId === fuelVehicle.id).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()) : []),
    [fuelLogs, fuelVehicle]
  );

  const { costPerKm, kmPerL } = useMemo(() => {
    if (vehicleFuelLogs.length < 2) return { costPerKm: null as number | null, kmPerL: null as number | null };
    const distKm = vehicleFuelLogs[0].odometer - vehicleFuelLogs[vehicleFuelLogs.length - 1].odometer;
    const used = vehicleFuelLogs.slice(0, -1);
    const consumed = used.reduce((sum, f) => sum + f.litres, 0);
    const spent = used.reduce((sum, f) => sum + f.litres * f.pricePerLitre, 0);
    if (distKm > 0 && consumed > 0) {
      const dist = toDisplayDistance(distKm);
      return { costPerKm: spent / dist, kmPerL: dist / consumed };
    }
    return { costPerKm: null, kmPerL: null };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicleFuelLogs, settings.distanceUnit]);

  const fuelThisMonth = useMemo(() => {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    return vehicleFuelLogs.filter((f) => new Date(f.date) >= monthStart).reduce((sum, f) => sum + f.litres * f.pricePerLitre, 0);
  }, [vehicleFuelLogs]);

  // Weekly Fuel Pass quota for this vehicle's class, and how much of it the fills logged in
  // RiyaLog this week add up to (the official balance is only in the government app).
  const quotas = useFuelQuotas(hasFuelPass);
  const quotaLitres = hasFuelPass && fuelVehicle ? quotas.litresPerWeek[quotaClass(fuelVehicle)] : null;
  const loggedThisWeek = useMemo(() => {
    const start = quotaWeekStart(quotas.weekStartsOn);
    return vehicleFuelLogs.filter((f) => new Date(`${f.date}T00:00:00`) >= start).reduce((sum, f) => sum + f.litres, 0);
  }, [vehicleFuelLogs, quotas.weekStartsOn]);
  const quotaLabel = quotaLitres != null ? ui.quotaPerWeekN.replace('{n}', String(quotaLitres)) : null;

  const openSheet = () => {
    if (electric) return;
    setFFuelType(defaultFuelName);
    setFLitres('');
    setFPrice(defaultFuelPrice);
    setFOdo(fuelVehicle ? String(fuelVehicle.mileage) : '');
    setFError('');
    setSheetOpen(true);
  };

  const fillTotal = (parseFloat(fLitres) || 0) * (parseFloat(fPrice) || 0);

  const saveFill = () => {
    const litres = parseFloat(fLitres);
    const price = parseFloat(fPrice);
    const odo = parseInt(fOdo, 10);
    if (!litres || litres <= 0 || !price || price <= 0 || !odo || !fuelVehicle || electric || !fuelTypeOptions.some(([name]) => shortName(name) === fFuelType)) {
      setFError(t.fillRequired);
      return;
    }
    dispatch(addFuelLog({ id: generateLocalId('f'), vehicleId: fuelVehicle.id, date: todayIso(), litres, pricePerLitre: price, odometer: odo, fuelType: fFuelType }));
    setSheetOpen(false);
    toast(ui.offlineSaved);
  };

  const title = hasFuelPass ? t.fuelPass : t.fuel;
  // The legacy label carries its own "+"; the buttons draw a plus icon instead.
  const addFillLabel = t.addFill.replace(/^\+\s*/, '');
  if (!fuelVehicle) {
    return (
      <Screen back narrow title={title} crumbs={[ui.profileTitle, title]}>
        <EmptyState icon={Fuel} title={t.noVehiclesYet} />
      </Screen>
    );
  }

  const stat = (value: string, label: string) => (
    <Card style={{ flex: 1, minWidth: 0 }} padding={space[4]}>
      <AppText variant="title" color="accent" numberOfLines={1} tabular>
        {value}
      </AppText>
      <AppText variant="caption" color="textMuted" numberOfLines={2}>
        {label}
      </AppText>
    </Card>
  );

  return (
    <Screen
      back
      narrow
      title={title}
      subtitle={t.fuelLogSub}
      crumbs={[ui.profileTitle, title]}
      actions={isDesktop && !electric ? <Button label={addFillLabel} icon={Plus} onPress={openSheet} /> : undefined}
    >
      {vehicles.length > 1 && (
        <View style={{ marginBottom: space[4] }}>
          <ChipGroup options={vehicles.map((v) => ({ value: v.id, label: v.name }))} selected={[fuelVehicle.id]} onChange={(v) => v[0] && setSelectedVehicleId(v[0])} accessibilityLabel={ui.vehicle} />
        </View>
      )}

      {electric && <EmptyState icon={Fuel} title={t.fuel} body={ui.electricFuelNote} />}

      {hasFuelPass && (
        <HeroSurface style={{ borderRadius: radius.lg, padding: space[5], marginBottom: space[5] }}>
          <AppText variant="overline" color={c.onHeroMuted}>
            {t.nationalFuelPass.toUpperCase()}
          </AppText>
          <AppText variant="h1" color={c.onHero} style={{ marginTop: space[1] }}>
            {fuelVehicle.registrationNumber}
          </AppText>
          <AppText variant="small" color={c.onHeroMuted}>
            {[fuelVehicle.brand, fuelVehicle.model, fuelVehicle.year].filter(Boolean).join(' · ')}
          </AppText>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space[4], marginTop: space[5] }}>
            <View style={{ flexShrink: 1 }}>
              <AppText variant="caption" color={c.onHeroMuted}>
                {ui.fuelQuota}
              </AppText>
              <AppText variant="bodyStrong" color={c.onHero}>
                {quotaLabel ?? '—'}
              </AppText>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <AppText variant="caption" color={c.onHeroMuted}>
                {ui.loggedThisWeek}
              </AppText>
              <AppText variant="bodyStrong" color={c.onHero} tabular>
                {quotaLitres != null ? `${+loggedThisWeek.toFixed(1)} / ${quotaLitres} L` : '—'}
              </AppText>
            </View>
          </View>
          {quotaLitres != null && (
            <View style={{ marginTop: space[3], gap: space[2] }}>
              <ProgressBar value={quotaLitres ? Math.min(100, (loggedThisWeek / quotaLitres) * 100) : 0} color={c.onHero} trackColor="rgba(255,255,255,0.22)" label={ui.loggedThisWeek} />
              <AppText variant="caption" color={c.onHeroMuted}>
                {ui.quotaAsOf.replace('{date}', formatDate(quotas.asOf, ui, { year: true }))}
              </AppText>
            </View>
          )}
        </HeroSurface>
      )}

      {hasFuelPass && <FuelPassWalletCard vehicle={fuelVehicle} quotaLabel={quotaLabel} />}

      {!electric && <View style={{ flexDirection: 'row', gap: space[3] }}>
        {stat(costPerKm ? fmtRate(costPerKm, settings.currency) : '—', t.costPerKm)}
        {stat(kmPerL ? `${kmPerL.toFixed(1)} ${unit}/L` : '—', t.efficiency)}
        {stat(fmtMoneyShort(fuelThisMonth, settings.currency), t.thisMonth)}
      </View>}

      {fuelPrices.length > 0 && (
        <View style={{ marginTop: space[6] }}>
          <SectionHeader title={t.fuelPrices} />
          <ListGroup>
            {fuelPrices.map(([name, price]) => {
              const since = priceSince(name);
              return (
                <ListRow
                  key={name}
                  title={name}
                  subtitle={since ? t.priceSince.replace('{date}', formatDate(since, ui, { year: true })) : undefined}
                  right={<AppText variant="bodyStrong" tabular>{`${fmtMoney(price, settings.currency)} / L`}</AppText>}
                />
              );
            })}
          </ListGroup>
          <View style={{ marginTop: space[2] }}>
            <Badge
              label={live.source === 'live' ? t.pricesFromCpc : live.source === 'saved' ? t.pricesOffline : t.indicative}
              tone={live.source === 'live' ? 'success' : 'neutral'}
            />
          </View>
        </View>
      )}

      {!electric && <View style={{ marginTop: space[6] }}>
        <SectionHeader title={t.recentFills} actionLabel={isDesktop ? undefined : addFillLabel} onAction={isDesktop ? undefined : openSheet} />
        {vehicleFuelLogs.length === 0 ? (
          <EmptyState icon={Fuel} title={t.noFills} actionLabel={addFillLabel} onAction={openSheet} />
        ) : (
          <ListGroup>
            {vehicleFuelLogs.map((f) => (
              <ListRow
                key={f.id}
                icon={Fuel}
                title={`${f.litres} L · ${f.fuelType}`}
                subtitle={`${formatDate(f.date, ui, { year: true })} · ${Math.round(toDisplayDistance(f.odometer)).toLocaleString()} ${unit}`}
                right={<AppText variant="bodyStrong" tabular>{fmtMoney(f.litres * f.pricePerLitre, settings.currency)}</AppText>}
              />
            ))}
          </ListGroup>
        )}
      </View>}

      <Sheet
        visible={sheetOpen && !electric}
        onClose={() => setSheetOpen(false)}
        title={t.addFillTitle}
        footer={
          <View style={{ flexDirection: 'row', gap: space[3] }}>
            <Button label={t.cancel} variant="secondary" onPress={() => setSheetOpen(false)} style={{ flex: 1 }} />
            <Button label={t.save} onPress={saveFill} style={{ flex: 1 }} />
          </View>
        }
      >
        <AppText variant="label" style={{ marginBottom: space[2] }}>
          {t.fuelType}
        </AppText>
        <ChipGroup
          options={fuelTypeOptions.map(([name]) => ({ value: shortName(name), label: shortName(name) }))}
          selected={[fFuelType]}
          onChange={(v) => {
            if (!v[0]) return;
            setFFuelType(v[0]);
            const price = fuelTypeOptions.find(([n]) => shortName(n) === v[0])?.[1];
            if (price != null) setFPrice(String(price));
          }}
          accessibilityLabel={t.fuelType}
        />
        <View style={{ flexDirection: 'row', gap: space[3], marginTop: space[4] }}>
          <View style={{ flex: 1 }}>
            <TextField label={t.litres} value={fLitres} onChangeText={setFLitres} keyboardType="decimal-pad" inputMode="decimal" placeholder="35" suffix="L" />
          </View>
          <View style={{ flex: 1 }}>
            <TextField label={t.pricePerLitre} value={fPrice} onChangeText={setFPrice} keyboardType="decimal-pad" inputMode="decimal" placeholder="341" />
          </View>
        </View>
        <TextField label={t.odometer} value={fOdo} onChangeText={setFOdo} keyboardType="number-pad" inputMode="numeric" suffix={unit} error={fError || null} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: space[4], borderRadius: radius.input, backgroundColor: c.surfaceAlt }}>
          <AppText variant="small" color="textMuted">
            {t.totalCost}
          </AppText>
          <AppText variant="bodyStrong" color="accent" tabular>
            {fmtMoney(fillTotal, settings.currency)}
          </AppText>
        </View>
      </Sheet>
    </Screen>
  );
}
