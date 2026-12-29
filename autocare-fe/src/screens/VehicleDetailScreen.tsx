import { CarStudio } from '@/components/vehicle/CarStudio';
import { VehicleShareButton } from '@/components/vehicle/VehicleSharing';
import { PlanUpgradeSheet } from '@/components/vehicle/PlanUpgradeSheet';
import { usePlanCopy } from '@/hooks/usePlanCopy';
import { UpgradeNotice } from '@/components/vehicle/UpgradeNotice';
import { selectVehicles } from '@/hooks/useVehicles';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CarFront, FileText, Gauge, Pencil, Plus, Share2, Star, Trash2, Upload, Wrench } from 'lucide-react-native';
import { setPrimaryVehicle } from '@/redux/slices/settingsSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { useUi } from '@/hooks/useUi';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useTheme } from '@/hooks/useTheme';
import { space } from '@/design/tokens';
import { fmt } from '@/i18n/ui';
import { RootStackParamList } from '@/navigation/types';
import { errorMessage, useDataActions } from '@/data/useDataActions';
import { buildReminderItems, heroStatus, serviceStatus } from '@/domain/renewals';
import { recordTitle, sortRecords } from '@/domain/services';
import { DOCUMENT_ICONS, documentStatus, documentTypeLabel } from '@/domain/documents';
import { formatDate, formatKm, formatMoney, monthNames, parseDate, todayIso } from '@/utils/format';
import { categoryLabel, fuelLabel, vehicleCategory, vehicleDisplayName } from '@/utils/vehicle';
import { Screen, TwoColumn } from '@/components/shell/Screen';
import { MileageSheet } from '@/components/shell/MileageSheet';
import { VehicleHeroCard } from '@/components/vehicle/VehicleHeroCard';
import { NextServiceCard } from '@/components/vehicle/NextServiceCard';
import { ReminderRow } from '@/components/vehicle/rows';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button, IconButton } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { AreaChart } from '@/components/ui/Charts';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/Feedback';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Tab = 'history' | 'documents';

export default function VehicleDetailScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<RootStackParamList, 'VehicleDetail'>>();
  const t = useUi();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const confirm = useConfirm();
  const actions = useDataActions();
  const { isDesktop, isMobile } = useBreakpoint();
  const { c } = useTheme();
  const vehicleId = route.params.vehicleId;
  const vehicle = useAppSelector((s) => s.vehicles.vehicles.find((v) => v.id === vehicleId));
  const vehicleStatus = useAppSelector((s) => s.vehicles.status);
  const allRecords = useAppSelector((s) => s.maintenance.records);
  const recordsStatus = useAppSelector((s) => s.maintenance.allStatus);
  const reminders = useAppSelector((s) => s.reminders.reminders);
  const allDocuments = useAppSelector((s) => s.documents.documents);
  const currency = useAppSelector((s) => s.settings.currency);
  const copy = usePlanCopy();
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  const [showShareUpgrade, setShowShareUpgrade] = useState(false);
  const [tab, setTab] = useState<Tab>('history');
  const [mileageOpen, setMileageOpen] = useState(false);

  const records = useMemo(() => sortRecords(allRecords.filter((r) => r.vehicleId === vehicleId)), [allRecords, vehicleId]);
  const documents = useMemo(() => allDocuments.filter((d) => d.vehicleId === vehicleId), [allDocuments, vehicleId]);
  const renewals = useMemo(
    () => (vehicle ? buildReminderItems([vehicle], records, reminders, t).filter((i) => !i.completed && i.source === 'vehicle').slice(0, 4) : []),
    [vehicle, records, reminders, t]
  );
  // Odometer readings oldest → newest, ending with the current reading.
  const mileageSeries = useMemo(() => {
    const pts = [...records].reverse().map((r) => ({ date: r.serviceDate, km: r.mileage }));
    if (vehicle && (pts.length === 0 || pts[pts.length - 1].km !== vehicle.mileage)) pts.push({ date: todayIso(), km: vehicle.mileage });
    return pts;
  }, [records, vehicle]);
  const mileagePoints = mileageSeries.map((p) => p.km);
  const vehicleCount = useAppSelector((s) => selectVehicles(s).length);
  const pro = useAppSelector((s) => s.vehicles.accountPlan === 'family');
  const isPrimary = useAppSelector((s) => selectVehicles(s)[0]?.id === vehicleId);

  if (vehicle?.locked) return <UpgradeNotice locked />;
  if (!vehicle) {
    return (
      <Screen back title={t.vehicleDetails}>
        {vehicleStatus === 'loading' ? (
          <ListSkeleton rows={4} />
        ) : vehicleStatus === 'failed' ? (
          <ErrorState />
        ) : (
          <EmptyState icon={CarFront} title={t.vehicleNotFound} actionLabel={t.myVehicles} onAction={() => navigation.navigate('Vehicles')} />
        )}
      </Screen>
    );
  }

  const name = vehicleDisplayName(vehicle);
  const status = serviceStatus(vehicle, records, t);
  const addService = () => navigation.navigate('ServiceForm', { vehicleId });

  const remove = async () => {
    const ok = await confirm({
      title: fmt(t.deleteVehicleTitle, { name }),
      body: t.deleteVehicleBody,
      confirmLabel: t.deleteVehicle,
      destructive: true,
    });
    if (!ok) return;
    try {
      await actions.deleteVehicle(vehicleId);
      toast(t.vehicleDeleted);
      navigation.navigate('Vehicles');
    } catch (e) {
      toast(errorMessage(e, t.errorBody), 'error');
    }
  };

  const specs: [string, string][] = [
    [t.vehicleCategory, categoryLabel(vehicleCategory(vehicle), t)],
    [t.registrationNumber, vehicle.registrationNumber],
    [t.year, vehicle.year ? String(vehicle.year) : '—'],
    [t.fuelType, fuelLabel(vehicle.fuelType, t) ?? '—'],
  ];

  const history =
    recordsStatus === 'loading' && records.length === 0 ? (
      <ListSkeleton rows={3} />
    ) : records.length === 0 ? (
      <EmptyState compact icon={Wrench} title={t.noServicesTitle} body={t.noServicesBody} actionLabel={t.addServiceRecord} onAction={addService} />
    ) : (
      <ListGroup>
        {records.map((r) => (
          <ListRow
            key={r.id}
            icon={Wrench}
            title={recordTitle(r, t)}
            subtitle={[formatDate(r.serviceDate, t, { year: true }), formatKm(r.mileage, t), r.garageName].filter(Boolean).join(' · ')}
            trailing={
              <AppText variant="bodyStrong" tabular>
                {formatMoney(r.cost, currency)}
              </AppText>
            }
            onPress={() => navigation.navigate('ServiceForm', { vehicleId, recordId: r.id })}
          />
        ))}
      </ListGroup>
    );

  const docs =
    documents.length === 0 ? (
      <EmptyState
        compact
        icon={FileText}
        title={t.noDocumentsTitle}
        body={t.noDocumentsBody}
        actionLabel={t.uploadDocument}
        onAction={() => navigation.navigate('AddDocument', { vehicleId })}
      />
    ) : (
      <>
        <ListGroup>
          {documents.slice(0, 5).map((d) => {
            const st = documentStatus(d, t);
            return (
              <ListRow
                key={d.id}
                icon={DOCUMENT_ICONS[d.type]}
                title={documentTypeLabel(d.type, t)}
                subtitle={st.line}
                trailing={st.badge ? <Badge label={st.badge.label} tone={st.badge.tone} /> : undefined}
                onPress={() => navigation.navigate('Documents', { vehicleId })}
              />
            );
          })}
        </ListGroup>
        <View style={{ flexDirection: 'row', gap: space[3], marginTop: space[3] }}>
          <View style={{ flex: 1 }}>
            <Button label={t.openWallet} variant="secondary" size="md" onPress={() => navigation.navigate('Documents', { vehicleId })} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label={t.uploadDocument} icon={Upload} variant="ghost" size="md" onPress={() => navigation.navigate('AddDocument', { vehicleId })} />
          </View>
        </View>
      </>
    );

  const first = mileageSeries[0];
  const last = mileageSeries[mileageSeries.length - 1];
  const pointLabel = (p: { date: string; km: number }) => {
    const d = parseDate(p.date);
    return `${d ? monthNames(t)[d.getMonth()] : ''} · ${formatKm(p.km, t)}`;
  };
  const mileageCard = (
    <Card>
      <AppText variant="title" style={{ marginBottom: space[3] }}>
        {t.mileageTrend}
      </AppText>
      {mileagePoints.length >= 2 ? (
        <>
          <AreaChart values={mileagePoints} accessibilityLabel={`${t.mileageTrend}: ${pointLabel(first)} → ${pointLabel(last)}`} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space[3], gap: space[2] }}>
            <AppText variant="small" color="textMuted" tabular>
              {pointLabel(first)}
            </AppText>
            <AppText variant="small" color="textMuted" tabular>
              {pointLabel(last)}
            </AppText>
          </View>
        </>
      ) : (
        <AppText variant="small" color="textMuted">
          {t.mileageTrendEmpty}
        </AppText>
      )}
      <Button label={t.updateMileage} icon={Gauge} variant="ghost" size="md" onPress={() => setMileageOpen(true)} style={{ marginTop: space[3] }} />
    </Card>
  );

  const documentsSection = (
    <View>
      <SectionHeader flush title={t.vehicleDocuments} actionLabel={t.openWallet} onAction={() => navigation.navigate('Documents', { vehicleId })} />
      {renewals.length === 0 ? (
        <AppText variant="small" color="textMuted">
          {t.editDatesHint}
        </AppText>
      ) : (
        <ListGroup>
          {renewals.map((i) => (
            <ReminderRow key={i.key} item={i} t={t} showVehicle={false} onPress={() => navigation.navigate('VehicleForm', { vehicleId })} />
          ))}
        </ListGroup>
      )}
    </View>
  );

  const specsCard = (
    <Card>
      {specs.map(([k, v], idx) => (
        <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space[3], paddingVertical: space[2], borderTopWidth: idx ? 1 : 0, borderColor: c.border }}>
          <AppText variant="small" color="textMuted">
            {k}
          </AppText>
          <AppText variant="small" weight="semibold" style={{ flexShrink: 1 }} align="right">
            {v}
          </AppText>
        </View>
      ))}
    </Card>
  );
  const deleteButton = <Button label={t.deleteVehicle} icon={Trash2} variant="dangerGhost" onPress={remove} />;

  const historyBlock = (
    <View>
      <SegmentedControl
        segments={[
          { value: 'history', label: t.serviceHistory },
          { value: 'documents', label: t.documentsTab },
        ]}
        value={tab}
        onChange={setTab}
        accessibilityLabel={t.vehicleDetails}
      />
      <View style={{ marginTop: space[4] }}>{tab === 'history' ? history : docs}</View>
      {tab === 'history' && records.length > 0 && (
        <Button label={t.addServiceRecord} icon={Plus} onPress={addService} style={{ marginTop: space[4] }} fullWidth />
      )}
    </View>
  );

  const hero = (
    <View style={{ gap: space[3] }}>
      <VehicleHeroCard
        vehicle={vehicle}
        eyebrow={isPrimary ? t.primaryVehicle : undefined}
        status={heroStatus(vehicle, records, t)}
        actionLabel={t.editVehicle}
        onPress={() => navigation.navigate('VehicleForm', { vehicleId })}
      />
      {process.env.EXPO_PUBLIC_CAR_STUDIO === '1' && <CarStudio key={vehicleId} vehicle={vehicle} />}
      {pro ? <VehicleShareButton vehicleId={vehicleId} /> : !isGuest && (
        <Button label={copy.share} icon={Share2} variant="secondary" fullWidth onPress={() => setShowShareUpgrade(true)} />
      )}
      <PlanUpgradeSheet reason={showShareUpgrade ? 'sharing' : null} onClose={() => setShowShareUpgrade(false)} />
      {pro && !isPrimary && vehicleCount > 1 && (
        <Button
          label={t.setAsPrimary}
          icon={Star}
          variant="secondary"
          onPress={() => {
            dispatch(setPrimaryVehicle(vehicleId));
            toast(t.primarySet);
          }}
        />
      )}
    </View>
  );

  return (
    <Screen
      back
      title={t.vehicleDetails}
      subtitle={t.vehicleDetailsSub}
      crumbs={[t.myVehicles, name]}
      actions={
        isMobile ? undefined : (
          <View style={{ flexDirection: 'row', gap: space[2] }}>
            <Button label={t.editVehicle} icon={Pencil} variant="secondary" size="md" onPress={() => navigation.navigate('VehicleForm', { vehicleId })} />
            <Button label={t.addServiceRecord} icon={Plus} size="md" onPress={addService} />
          </View>
        )
      }
    >
      {isDesktop ? (
        <TwoColumn
          main={
            <View style={{ gap: space[5] }}>
              {hero}
              {mileageCard}
              {historyBlock}
            </View>
          }
          aside={
            <View style={{ gap: space[5] }}>
              <NextServiceCard status={status} onAddService={addService} />
              {documentsSection}
              {specsCard}
              {deleteButton}
            </View>
          }
        />
      ) : (
        <View style={{ gap: space[5] }}>
          {hero}
          <NextServiceCard status={status} onAddService={addService} />
          {mileageCard}
          {historyBlock}
          {documentsSection}
          {specsCard}
          {deleteButton}
        </View>
      )}
      <MileageSheet visible={mileageOpen} onClose={() => setMileageOpen(false)} vehicleId={vehicleId} />
    </Screen>
  );
}
