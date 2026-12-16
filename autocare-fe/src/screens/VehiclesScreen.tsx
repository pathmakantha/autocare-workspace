import { SharedVehicles } from '@/components/vehicle/VehicleSharing';
import { usePlanCopy } from '@/hooks/usePlanCopy';
import { useVehicles } from '@/hooks/useVehicles';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ArrowRight, CarFront, Lock, Plus } from 'lucide-react-native';
import { useAppSelector } from '@/redux/hooks';
import { PLAN_LIMITS } from '@/redux/slices/settingsSlice';
import { PlanUpgradeSheet, type UpgradeReason } from '@/components/vehicle/PlanUpgradeSheet';
import { useUi } from '@/hooks/useUi';
import { useTheme } from '@/hooks/useTheme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { radius, space } from '@/design/tokens';
import { RootStackParamList } from '@/navigation/types';
import { useRefreshAccount } from '@/data/AccountDataContext';
import { heroStatus, vehicleHealth } from '@/domain/renewals';
import { formatKm } from '@/utils/format';
import { vehicleCategory, vehicleDisplayName } from '@/utils/vehicle';
import type { Vehicle } from '@/types/vehicle';
import { Screen } from '@/components/shell/Screen';
import { VehicleHeroCard } from '@/components/vehicle/VehicleHeroCard';
import { SharedVehicleBadge, useIsOwnedVehicleShared } from '@/components/vehicle/SharedVehicleBadge';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { VehiclePicture } from '@/components/vehicle/VehiclePicture';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';

type Nav = NativeStackNavigationProp<RootStackParamList>;

function VehicleRowCard({ vehicle, onPress }: { vehicle: Vehicle; onPress: () => void }) {
  const t = useUi();
  const { c } = useTheme();
  const records = useAppSelector((s) => s.maintenance.records);
  const health = vehicleHealth(vehicle, records, t);
  const name = vehicleDisplayName(vehicle);
  const shared = useIsOwnedVehicleShared(vehicle.id);
  const copy = usePlanCopy();
  return (
    <Card onPress={onPress} accessibilityLabel={`${name}, ${vehicle.registrationNumber}, ${health.label}${shared ? ', ' + copy.sharedBadge : ''}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[4] }}>
        <View style={{ width: 92, height: 56, borderRadius: radius.input, backgroundColor: vehicle.photo ? c.heroStart : c.surfaceAlt, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          <VehiclePicture vehicle={vehicle} width={vehicle.photo ? 92 : 84} radius={0} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="title" numberOfLines={1}>
            {name}
          </AppText>
          <AppText variant="small" color="textMuted" numberOfLines={1}>
            {vehicle.registrationNumber} · {formatKm(vehicle.mileage, t)}
          </AppText>
        </View>
        <View style={{ gap: space[2], alignItems: 'flex-end' }}>
          <Badge label={health.label} tone={health.tone} />
          {shared && <SharedVehicleBadge />}
        </View>
      </View>
      <View style={{ height: 1, backgroundColor: c.border, marginVertical: space[3] }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
        <AppText variant="label" color="accent">
          {t.viewVehicle}
        </AppText>
        <ArrowRight size={16} color={c.accent} />
      </View>
    </Card>
  );
}

export default function VehiclesScreen() {
  const navigation = useNavigation<Nav>();
  const t = useUi();
  const refresh = useRefreshAccount();
  const { isDesktop, isMobile } = useBreakpoint();
  const vehicles = useVehicles();
  const status = useAppSelector((s) => s.vehicles.status);
  const records = useAppSelector((s) => s.maintenance.records);
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  const copy = usePlanCopy();
  const locked = useAppSelector((s) => s.vehicles.vehicles).filter((vehicle) => vehicle.locked);
  const plan = useAppSelector((s) => s.vehicles.accountPlan);
  const plus = useAppSelector(s => s.vehicles.attachmentPolicy?.tier === 'homePlus') && plan === 'family';
  const vehicleCount = useAppSelector((s) => s.vehicles.vehicles.length);
  const atLimit = vehicleCount >= (plus && !isGuest ? 10 : PLAN_LIMITS[isGuest ? 'free' : plan]);
  const [upgrade, setUpgrade] = useState<UpgradeReason | null>(null);
  const addVehicle = () => {
    if (atLimit) setUpgrade('vehicle-limit');
    else navigation.navigate('VehicleForm');
  };

  const [primary, ...others] = vehicles;
  const open = (v: Vehicle) => navigation.navigate('VehicleDetail', { vehicleId: v.id });
  const addButton = (
    <Button
      label={t.addVehicle}
      icon={Plus}
      variant={isMobile ? 'secondary' : 'primary'}
      fullWidth={isMobile}
      onPress={addVehicle}
    />
  );

  return (
    <Screen
      title={t.myVehicles}
      subtitle={t.myVehiclesSub}
      crumbs={[t.personalGarage, t.myVehicles]}
      actions={!isMobile && vehicles.length > 0 ? addButton : undefined}
      onRefresh={refresh}
    >
      {status === 'loading' && vehicles.length === 0 ? (
        <View style={{ gap: space[4] }}>
          <Skeleton height={340} rounded={24} />
          <Skeleton height={120} rounded={16} />
        </View>
      ) : status === 'failed' && vehicles.length === 0 ? (
        <ErrorState onRetry={refresh} />
      ) : !primary ? (
        <EmptyState
          icon={CarFront}
          title={t.noVehiclesTitle}
          body={t.noVehiclesBody}
          actionLabel={t.addVehicle}
          onAction={addVehicle}
        />
      ) : (
        <View style={{ gap: space[4] }}>
          <View style={{ flexDirection: isDesktop ? 'row' : 'column', gap: space[4], alignItems: 'flex-start' }}>
            <View style={{ flex: isDesktop ? 1.4 : undefined, width: isDesktop ? undefined : '100%' }}>
              <VehicleHeroCard
                vehicle={primary}
                eyebrow={t.primaryVehicle}
                status={heroStatus(primary, records, t)}
                actionLabel={t.viewVehicle}
                onPress={() => open(primary)}
              />
            </View>
            {others.length > 0 && (
              <View style={{ flex: isDesktop ? 1 : undefined, width: isDesktop ? undefined : '100%', gap: space[4] }}>
                {others.map((v) => (
                  <VehicleRowCard key={v.id} vehicle={v} onPress={() => open(v)} />
                ))}
              </View>
            )}
          </View>
          {isMobile && addButton}
        </View>
      )}
      {locked.map((vehicle) => (
        <View key={vehicle.id} style={{ marginTop: space[3] }}>
          <Card onPress={() => setUpgrade('locked-vehicle')}>
            <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center' }}>
              <Lock size={18} />
              <AppText variant="title">{vehicle.name}</AppText>
            </View>
            <AppText variant="small" color="textMuted">{copy.locked}</AppText>
          </Card>
        </View>
      ))}
      {!isGuest && <SharedVehicles />}
      <PlanUpgradeSheet reason={upgrade} atProLimit={!isGuest && plan !== 'free'} onClose={() => setUpgrade(null)} />
    </Screen>
  );
}
